// node --test _tests/breakaway-coach.test.mjs — the BREAKAWAY weekly emails: who gets which one
// and when, what it says in six languages, the hourly sender and the stop page.
// Resend is a fake; storage is a Map; the clock is passed in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, recordBreakaway, stateKey } from '../netlify/lib/breakaway.mjs';
import { makeToken, COOKIE_NAME } from '../netlify/lib/paywall.mjs';
import { C, PLAN, DAYS, RETEST_DAY, STOP_PREFIX, due, mainState, progress, coachMail, weekRows, shortDate, longDate, localNow, tzOf, pickDue, pickMail } from '../netlify/lib/breakaway-coach.mjs';
import { makeRun } from '../netlify/functions/breakaway-coach.mjs';
import { makeHandler as emails } from '../netlify/functions/breakaway-emails.mjs';
import { makeHandler as program } from '../netlify/functions/breakaway-program.mjs';
import { clean } from '../netlify/functions/breakaway-state.mjs';

const ENV = { COOKIE_SECRET: 'test-secret', RESEND_API_KEY: 're_test', STRIPE_SECRET_KEY: 'sk_test' };
const mem = () => {
  const m = new Map();
  return {
    map: m,
    get: async (k, o) => { const v = m.get(k); if (v == null) return null; return o?.type === 'json' ? JSON.parse(v) : v; },
    setJSON: async (k, v) => { m.set(k, JSON.stringify(v)); },
    set: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
    list: async ({ prefix = '' } = {}) => ({ blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, etag: 'x' })), directories: [] }),
  };
};
const req = (url, init = {}) => new Request(`https://elitehockeydrills.com${url}`, init);
// 14:00 UTC = 08:00 in Chicago (-360), 15:00 in Prague (+60)
const at = (iso) => Date.parse(iso);
const st = (o = {}) => ({ level: 2, start: '2026-12-19', done: {}, doneAt: {}, tests: {}, ts: { start: 1 }, tz: 60, ...o });
const doneKeys = (n) => Object.fromEntries(DAYS.filter((d) => !d.r).slice(0, n).map((d) => [`w${d.w}s${d.n - 1}`, true]));

// One made-up buyer with saved progress, the hourly sender, and a fake Resend that records what it got.
// bought: when the purchase was recorded (a fixed day, so the first-day reminder never depends on today's date)
async function world({ lang = 'en', state = st(), gift = null, email = 'pat@example.test', fail = false, bought = Date.parse('2026-12-01T00:00:00Z') } = {}) {
  const buyers = mem(); const codes = mem(); const stateStore = mem(); const coach = mem();
  const rec = await recordBreakaway({ buyers, codes, email, sid: 'cs_x', lang });
  rec.t = bought;
  await buyers.setJSON(`buyer:${email}:breakaway`, rec);
  if (state) await stateStore.setJSON(await stateKey(email), state);
  if (gift) await stateStore.setJSON(await stateKey(`code:${rec.code}`), gift);
  const sent = [];
  const box = { fail };
  const fetchImpl = async (url, init) => {
    if (box.fail) return new Response('boom', { status: 500 });
    sent.push({ url, key: init.headers['Idempotency-Key'], body: JSON.parse(init.body) });
    return new Response('{"id":"x"}', { status: 200 });
  };
  const run = makeRun({ env: ENV, stores: () => ({ buyers, state: stateStore, coach }), fetchImpl, pause: 0 });
  return { buyers, codes, stateStore, coach, rec, sent, run, box, email };
}

test('every language has every text, with the same placeholders', () => {
  const walk = (a, b, path, lang) => {
    for (const k of Object.keys(a)) {
      const p = `${lang}.${path}${k}`;
      assert.ok(b[k] !== undefined && b[k] !== '', p);
      if (typeof a[k] === 'object') { walk(a[k], b[k], `${path}${k}.`, lang); continue; }
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      if (k !== 'loc') assert.equal(ph(b[k]), ph(a[k]), `placeholders ${p}`);
    }
  };
  for (const l of LANGS) { walk(C.en, C[l], '', l); walk(C[l], C.en, '', `en<-${l}`); }
});

test('the seven emails sit on Day 1, the first day of weeks 2–6 and Day 42', () => {
  assert.deepEqual(PLAN.map((p) => [p.id, p.day]), [['d1', 0], ['w2', 7], ['w3', 14], ['w4', 21], ['w5', 28], ['w6', 35], ['d42', 41]]);
  assert.equal(RETEST_DAY, 41);
  assert.equal(DAYS.filter((d) => !d.r).length, 19);
});

test('due: only on the day itself, between 08:00 and 21:00 where the player is', () => {
  const s = st(); // Prague, first day 19 Dec
  assert.equal(due(s, 'cs', at('2026-12-19T06:59:00Z')), null, '07:59 local: too early');
  assert.equal(due(s, 'cs', at('2026-12-19T07:00:00Z')).id, 'd1', '08:00 local');
  assert.equal(due(s, 'cs', at('2026-12-19T19:59:00Z')).id, 'd1', '20:59 local');
  assert.equal(due(s, 'cs', at('2026-12-19T20:00:00Z')), null, '21:00 local: too late');
  assert.equal(due(s, 'cs', at('2026-12-20T10:00:00Z')), null, 'Day 2: nothing');
  assert.equal(due(s, 'cs', at('2026-12-18T23:30:00Z')), null, '00:30 on Day 1: not yet');
  // a player in Vancouver (-480): Day 1 starts 8 hours after it does in UTC
  const v = st({ tz: -480 });
  assert.equal(due(v, 'en', at('2026-12-19T15:00:00Z')), null, '07:00 in Vancouver');
  assert.equal(due(v, 'en', at('2026-12-19T16:00:00Z')).id, 'd1');
  assert.equal(due(v, 'en', at('2026-12-20T04:30:00Z')).id, 'd1', '20:30 in Vancouver is still Day 1');
  assert.equal(due(st({ start: '' }), 'en', at('2026-12-19T16:00:00Z')), null, 'no first day, no email');
  assert.equal(due(null, 'en', at('2026-12-19T16:00:00Z')), null);
});

test('due: time zone falls back to a guess by language when the page never sent one', () => {
  assert.equal(tzOf({ tz: 330 }, 'en'), 330);
  assert.equal(tzOf({}, 'en'), -360);
  assert.equal(tzOf({ tz: 99999 }, 'fi'), 120);
  assert.equal(tzOf({ tz: '60' }, 'ru'), 180);
  assert.deepEqual(localNow(at('2026-12-19T23:30:00Z'), 60), { date: '2026-12-20', hour: 0 });
});

test('due: the right email each week; nobody who never ticked a session hears from us after week 2', () => {
  const day = (n) => at('2026-12-19T12:00:00Z') + n * 864e5;
  const ids = [0, 7, 14, 21, 28, 35, 41].map((n) => due(st({ done: doneKeys(1) }), 'en', day(n)).id);
  assert.deepEqual(ids, ['d1', 'w2', 'w3', 'w4', 'w5', 'w6', 'd42']);
  for (const n of [1, 6, 8, 13, 20, 40, 42, 60]) assert.equal(due(st({ done: doneKeys(1) }), 'en', day(n)), null, `day ${n + 1}`);
  const none = st();
  assert.equal(due(none, 'en', day(7)).late, true, 'week 2, nothing ticked: the "move your first day" email');
  for (const n of [14, 21, 28, 35, 41]) assert.equal(due(none, 'en', day(n)), null, `day ${n + 1}, nothing ticked`);
});

test('progress counts the 19 training sessions; the retest is extra', () => {
  assert.deepEqual(progress(st({ done: doneKeys(5) }), 7), { x: 5, y: 4 });
  assert.deepEqual(progress(st({ done: { ...doneKeys(19), w6s2: true, junk: true } }), 41), { x: 19, y: 19 });
  assert.deepEqual(progress(st(), 14), { x: 0, y: 8 });
});

test('one series per purchase: the copy with more sessions done, then the one set last', () => {
  const own = st({ ts: { start: 10 } });
  const gift = st({ start: '2026-12-21', ts: { start: 20 } });
  assert.equal(mainState(own, null).who, 'buyer');
  assert.equal(mainState(null, gift).who, 'gift');
  assert.equal(mainState(own, gift).who, 'gift', 'same sessions done: the first day set last wins');
  assert.equal(mainState(st({ done: doneKeys(2), ts: { start: 10 } }), gift).who, 'buyer', 'more sessions done wins');
  assert.equal(mainState(st({ start: '' }), null), null);
  assert.equal(mainState(null, null), null);
});

test('dates read right in each language', () => {
  assert.equal(shortDate('en', '2026-12-19'), 'Sat, Dec 19');
  assert.equal(longDate('en', '2026-12-19'), 'December 19');
  assert.match(shortDate('cs', '2026-12-19'), /^so 19\. ?12\.$/);
  assert.equal(longDate('cs', '2026-12-19'), '19. prosince');
  assert.match(shortDate('sv', '2026-12-19'), /^lör 19 dec\.?$/);
  assert.match(shortDate('de', '2026-12-19'), /^Sa\., 19\. Dez\.?$/);
  assert.equal(longDate('de', '2026-12-19'), '19. Dezember');
  assert.match(shortDate('fi', '2026-12-19'), /^la 19\.12\.$/);
  assert.equal(longDate('fi', '2026-12-19'), '19. joulukuuta');
  assert.match(shortDate('ru', '2026-12-19'), /^сб, 19 дек\.?$/);
  assert.equal(longDate('ru', '2026-12-19'), '19 декабря');
});

test('Day 1 email: the week with dates, today marked, the minutes of the player\'s level', () => {
  const s = st({ level: 1 });
  const item = due(s, 'en', at('2026-12-19T12:00:00Z'));
  const mail = coachMail({ lang: 'en', item, state: s, link: 'https://x/open', stopLink: 'https://x/stop' });
  assert.equal(mail.subject, 'BREAKAWAY: Day 1 is today');
  assert.match(mail.html, /Day 1 of 42/);
  assert.match(mail.html, /About 55 minutes in all/);
  const rows = weekRows('en', s.start, 1, 1, '2026-12-19');
  assert.deepEqual(rows.map((r) => r.date), ['2026-12-19', '2026-12-20', '2026-12-22', '2026-12-24']);
  assert.equal(rows[0].label, 'Day 1 test + Session 1: ACCELERATION + LEGS');
  assert.equal(rows[0].min, '55 min');
  assert.equal(rows[3].label, 'Session 4: THE SHIFT');
  assert.equal(rows[3].min, '35 min');
  assert.match(mail.html, />Today</);
  assert.match(mail.html, /Sun, Dec 20/);
  assert.match(mail.text, /- Today: Day 1 test \+ Session 1: ACCELERATION \+ LEGS \(55 min\)/);
  assert.match(mail.html, /href="https:\/\/x\/open"/);
  assert.match(mail.html, /href="https:\/\/x\/stop"/);
  assert.match(mail.text, /Stop these emails: https:\/\/x\/stop/);
  assert.ok(!/Done so far/.test(mail.html), 'no progress line on Day 1');
  // no level picked yet: the range over the three levels
  assert.match(coachMail({ lang: 'en', item, state: st({ level: null }), link: 'a', stopLink: 'b' }).html, /About 55–60 minutes/);
});

test('week emails: on track, behind, and the "move your first day" one', () => {
  const now = at('2026-12-26T12:00:00Z'); // first day of week 2
  const on = st({ done: doneKeys(4) });
  const a = coachMail({ lang: 'en', item: due(on, 'en', now), state: on, link: 'a', stopLink: 'b' });
  assert.equal(a.subject, 'BREAKAWAY: Week 2 starts today');
  assert.match(a.html, /Week 2 of 6 · THE BREAK/);
  assert.match(a.html, /Done so far: 4 of 19 sessions\./);
  assert.ok(!/were planned/.test(a.html));
  assert.match(a.html, /Session 4: THE SHIFT/);
  assert.match(a.html, /50 min/, 'week 2 minutes for level 2');
  const beh = st({ done: doneKeys(2) });
  const b = coachMail({ lang: 'en', item: due(beh, 'en', now), state: beh, link: 'a', stopLink: 'b' });
  assert.match(b.html, /Done so far: 2 of 19 sessions \(4 were planned by today\)\. Missed one\? Do not double up/);
  const none = st();
  const c = coachMail({ lang: 'en', item: due(none, 'en', now), state: none, link: 'a', stopLink: 'b' });
  assert.equal(c.subject, 'BREAKAWAY: Not started yet? Move your first day');
  assert.ok(!/This week/.test(c.html) && !/Done so far/.test(c.html));
  // week 6 names the retest date; the retest is in the list
  const w6 = st({ done: doneKeys(17) });
  const d = coachMail({ lang: 'en', item: due(w6, 'en', at('2027-01-23T12:00:00Z')), state: w6, link: 'a', stopLink: 'b' });
  assert.match(d.html, /then the retest \(Fri, Jan 29\)/);
  assert.match(d.html, /Day 42: retest/);
});

test('retest day: the buyer\'s own Day 1 numbers; a gift code\'s numbers are not shown to the buyer', () => {
  const s = st({ done: doneKeys(19), tests: { broad: { a: '212' }, sprint: { a: '2,05' }, hang: { a: '48 s' }, wallsit: {} } });
  const item = due(s, 'en', at('2027-01-29T12:00:00Z'));
  assert.equal(item.id, 'd42');
  const own = coachMail({ lang: 'en', item, state: s, who: 'buyer', link: 'https://x/t', stopLink: 'b' });
  assert.match(own.html, /Day 42 of 42/);
  assert.match(own.html, /Broad Jump: 212 cm/);
  assert.match(own.html, /10m Acceleration Sprint: 2,05 s/);
  assert.match(own.html, /: 48 s</, 'a value typed with its own unit is shown as typed');
  assert.match(own.html, /Open the test card/);
  const gift = coachMail({ lang: 'en', item, state: s, who: 'gift', link: 'https://x/plain', stopLink: 'b' });
  assert.ok(!/212/.test(gift.html) && !/212/.test(gift.text));
  assert.match(gift.html, /the player who uses your gift code/);
});

test('every email builds in every language with nothing left unfilled or unescaped', () => {
  const cases = [
    [st({ done: doneKeys(1) }), 0], [st({ done: doneKeys(4) }), 7], [st(), 7], [st({ done: doneKeys(6) }), 14],
    [st({ done: doneKeys(11) }), 21], [st({ done: doneKeys(14) }), 28], [st({ done: doneKeys(17) }), 35],
    [st({ done: doneKeys(19), tests: { broad: { a: '<b>212</b>' } } }), 41],
  ];
  for (const l of LANGS) for (const who of ['buyer', 'gift']) for (const [s, n] of cases) {
    const item = due(s, l, at('2026-12-19T12:00:00Z') + n * 864e5);
    assert.ok(item, `${l} day ${n + 1}`);
    const m = coachMail({ lang: l, item, state: s, who, link: 'https://elitehockeydrills.com/breakaway/program?lang=en&t=a.b', stopLink: 'https://elitehockeydrills.com/breakaway/emails?l=en&t=c.d' });
    for (const part of [m.subject, m.html, m.text]) {
      assert.ok(!/\{\w+\}/.test(part), `${l} ${item.id}: unfilled placeholder`);
      assert.ok(!/undefined|NaN|\[object/.test(part), `${l} ${item.id}: bad value`);
    }
    assert.ok(!m.html.includes('<b>212</b>'), 'typed values are escaped');
    assert.ok(m.subject.startsWith('BREAKAWAY: ') && m.subject.length < 80, `${l} ${item.id} subject`);
    assert.ok(m.html.includes(esc5(C[l].stop)), `${l} ${item.id}: stop link text`);
    assert.ok(!/App Store|Google Play|\$|€|Kč/.test(m.text), `${l} ${item.id}: no selling`);
  }
});
const esc5 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('the hourly sender: sends once, in the buyer\'s language, with a stop link a mail app can use', async () => {
  const w = await world({ lang: 'cs', state: st({ done: doneKeys(4) }) });
  const now = at('2026-12-26T07:00:00Z'); // 08:00 in Prague, first day of week 2
  assert.deepEqual(pick(await w.run(now - 3600e3)), { buyers: 1, due: 0, sent: 0, errors: 0 }, '07:00 local: nothing');
  assert.deepEqual(pick(await w.run(now)), { buyers: 1, due: 1, sent: 1, errors: 0 });
  assert.equal(w.sent.length, 1);
  const m = w.sent[0];
  assert.equal(m.url, 'https://api.resend.com/emails');
  assert.deepEqual(m.body.to, ['pat@example.test']);
  assert.equal(m.body.subject, 'BREAKAWAY: Dnes začíná Týden 2');
  assert.equal(m.body.reply_to, 'elitehockeydrills@gmail.com');
  assert.match(m.body.from, /access@elitehockeydrills\.com/);
  assert.equal(m.body.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  const stop = m.body.headers['List-Unsubscribe'].slice(1, -1);
  assert.match(stop, /^https:\/\/elitehockeydrills\.com\/breakaway\/emails\?l=cs&t=/);
  assert.match(m.key, /^bk-coach\/[0-9a-f]{16}\/w2@2026-12-19$/);
  assert.ok(!m.key.includes('pat@'), 'no address in the key');
  assert.match(m.body.html, /Zatím hotovo: 4 z 19 tréninků\./);
  // the button is the buyer's own forever link: it opens the program
  const link = m.body.html.match(/href="(https:\/\/elitehockeydrills\.com\/breakaway\/program[^"]+)"/)[1].replace(/&amp;/g, '&');
  const open = await program({ env: ENV, sealed: {}, stores: () => ({ buyers: w.buyers, codes: w.codes }) })(req(link.replace('https://elitehockeydrills.com', '')));
  assert.notEqual(open.status, 403, 'the link in the email is let in');
  // the same hour again, and every later hour of that day: nothing more
  for (const h of [0, 1, 5, 12]) assert.equal((await w.run(now + h * 3600e3)).sent, 0);
  assert.equal(w.sent.length, 1);
  assert.equal((await w.coach.get('beat', { type: 'json' })).ok, true);
});
const pick = (o) => ({ buyers: o.buyers, due: o.due, sent: o.sent, errors: o.errors });

test('the hourly sender: the whole six weeks = seven emails, never two in a day', async () => {
  const w = await world({ state: st({ tz: -300, done: doneKeys(1) }) });
  const start = at('2026-12-19T00:00:00Z');
  for (let h = 0; h < 45 * 24; h += 1) await w.run(start + h * 3600e3);
  assert.deepEqual(w.sent.map((m) => m.key.split('/')[2]), ['d1', 'w2', 'w3', 'w4', 'w5', 'w6', 'd42'].map((i) => `${i}@2026-12-19`));
  assert.deepEqual(w.sent.map((m) => m.body.subject), [
    'BREAKAWAY: Day 1 is today', 'BREAKAWAY: Week 2 starts today', 'BREAKAWAY: Week 3 starts today: THE RETURN',
    'BREAKAWAY: Week 4 starts today: halfway', 'BREAKAWAY: Week 5 starts today: THE BREAKAWAY',
    'BREAKAWAY: The last week starts today', 'BREAKAWAY: Day 42: retest day',
  ]);
});

test('the hourly sender: no first day, stopped, switched off or not set up = no email', async () => {
  const now = at('2026-12-19T12:00:00Z');
  const a = await world({ state: st({ start: '' }) });
  assert.equal((await a.run(now)).sent, 0);
  const none = await world({ state: null });
  assert.equal((await none.run(now)).sent, 0);
  const b = await world();
  await b.coach.setJSON('off:pat@example.test', { t: 1 });
  assert.deepEqual(pick(await b.run(now)), { buyers: 1, due: 1, sent: 0, errors: 0 });
  const c = await world();
  const off = makeRun({ env: { ...ENV, BREAKAWAY_COACH_OFF: '1' }, stores: () => ({ buyers: c.buyers, state: c.stateStore, coach: c.coach }), fetchImpl: async () => { throw new Error('must not send'); }, pause: 0 });
  assert.equal((await off(now)).note, 'switched off');
  const noKey = makeRun({ env: { COOKIE_SECRET: 'x' }, stores: () => ({ buyers: c.buyers, state: c.stateStore, coach: c.coach }), fetchImpl: async () => { throw new Error('must not send'); }, pause: 0 });
  assert.equal((await noKey(now)).ok, false);
  // a buyer of another program is not a BREAKAWAY buyer
  const d = await world({ state: null });
  await d.buyers.setJSON('buyer:other@example.test:19-39', { sid: 'x', program: '19-39', t: 1 });
  assert.equal((await d.run(now)).buyers, 1);
});

test('the hourly sender: a failed send is tried again the next hour, and still goes out once', async () => {
  const w = await world({ fail: true });
  const now = at('2026-12-19T12:00:00Z');
  const first = await w.run(now);
  assert.deepEqual(pick(first), { buyers: 1, due: 1, sent: 0, errors: 1 });
  assert.equal(first.ok, false);
  w.box.fail = false;
  assert.equal((await w.run(now + 3600e3)).sent, 1);
  assert.equal((await w.run(now + 2 * 3600e3)).sent, 0);
  assert.equal(w.sent.length, 1);
});

test('the hourly sender: a moved first day gets its Day 1 email on the new day, never two within 20 hours', async () => {
  const w = await world();
  const key = await stateKey(w.email);
  assert.equal((await w.run(at('2026-12-19T12:00:00Z'))).sent, 1);
  // moved to the 26th: Day 1 again on the 26th, and no "week 2" email that day
  await w.stateStore.setJSON(key, st({ start: '2026-12-26', ts: { start: 5 } }));
  assert.equal((await w.run(at('2026-12-26T12:00:00Z'))).sent, 1);
  assert.equal(w.sent[1].body.subject, 'BREAKAWAY: Day 1 is today');
  // moved again the same afternoon so that today is the first day of week 2: held back
  await w.stateStore.setJSON(key, st({ start: '2026-12-19', done: doneKeys(3), ts: { start: 6 } }));
  assert.deepEqual(pick(await w.run(at('2026-12-26T15:00:00Z'))), { buyers: 1, due: 1, sent: 0, errors: 0 });
});

test('the hourly sender: the player uses the gift code = plain link, a note for the buyer, the player\'s dates', async () => {
  const w = await world({ lang: 'de', state: null, gift: st({ start: '2026-12-21', done: doneKeys(1) }) });
  assert.equal((await w.run(at('2026-12-19T12:00:00Z'))).sent, 0);
  assert.equal((await w.run(at('2026-12-21T12:00:00Z'))).sent, 1);
  const html = w.sent[0].body.html;
  assert.match(html, /href="https:\/\/elitehockeydrills\.com\/breakaway\/program\?lang=de"/);
  assert.ok(!/program\?lang=de&amp;t=/.test(html), 'no personal link in an email meant to be forwarded');
  assert.match(html, /die deinen Geschenkcode nutzt/);
  assert.deepEqual(w.sent[0].body.to, ['pat@example.test']);
});

test('the stop page: opening the link stops nothing; the button stops; it can be turned back on', async () => {
  const w = await world();
  const h = emails({ env: ENV, store: () => w.coach, clock: () => at('2026-12-19T12:00:00Z') });
  const t = await makeToken(ENV.COOKIE_SECRET, `${STOP_PREFIX}pat@example.test`, 3600);
  const url = `/breakaway/emails?l=sv&t=${t}`;
  const get = await h(req(url));
  assert.equal(get.status, 200);
  const body = await get.text();
  assert.match(body, /Stoppa veckomejlen\?/);
  assert.match(body, /<form method="post">/);
  assert.ok(!/googletagmanager|visits\.js|gtag\(/.test(body), 'no analytics on a page whose address is personal');
  assert.equal(await w.coach.get('off:pat@example.test'), null, 'a scanner that opens the link stops nothing');
  // what a mail app's own unsubscribe button sends
  const post = await h(req(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' }));
  assert.equal(post.status, 200);
  assert.match(await post.text(), /Inga fler veckomejl/);
  assert.ok(await w.coach.get('off:pat@example.test'));
  assert.equal((await w.run(at('2026-12-19T13:00:00Z'))).sent, 0, 'stopped = nothing is sent');
  assert.match(await (await h(req(url))).text(), /Slå på dem igen/, 'the page remembers');
  const on = await h(req(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'on=1' }));
  assert.match(await on.text(), /Veckomejlen är på igen/);
  assert.equal(await w.coach.get('off:pat@example.test'), null);
  assert.equal((await w.run(at('2026-12-19T14:00:00Z'))).sent, 1);
});

test('the stop page: a wrong or foreign link does nothing; the stop link opens nothing else', async () => {
  const w = await world();
  const h = emails({ env: ENV, store: () => w.coach });
  assert.equal((await h(req('/breakaway/emails?t=nonsense'))).status, 400);
  assert.equal((await h(req('/breakaway/emails'))).status, 400);
  // an access link is not a stop link
  const access = await makeToken(ENV.COOKIE_SECRET, 'pat@example.test', 3600);
  assert.equal((await h(req(`/breakaway/emails?t=${access}`, { method: 'POST', body: '' }))).status, 400);
  assert.equal(await w.coach.get('off:pat@example.test'), null);
  // and a stop link is not an access link: not as ?t=, not as a cookie
  const stop = await makeToken(ENV.COOKIE_SECRET, `${STOP_PREFIX}pat@example.test`, 3600);
  const prog = program({ env: ENV, sealed: {}, stores: () => ({ buyers: w.buyers, codes: w.codes }) });
  assert.equal((await prog(req(`/breakaway/program?lang=en&t=${stop}`))).status, 403);
  assert.equal((await prog(req('/breakaway/program?lang=en', { headers: { cookie: `${COOKIE_NAME}=${stop}` } }))).status, 403);
  assert.equal((await h(req(`/breakaway/emails?t=${stop}`, { method: 'PUT' }))).status, 405);
});

test('is it alive: the time of the last run, and nothing about anybody', async () => {
  const w = await world();
  const now = at('2026-12-19T12:00:00Z');
  const h = (clock) => emails({ env: ENV, store: () => w.coach, clock: () => clock });
  assert.deepEqual(await (await h(now)(req('/api/breakaway-coach'))).json(), { ok: false, last_run: null, note: 'no run recorded yet' });
  await w.run(now);
  const a = await (await h(now + 10 * 60000)(req('/api/breakaway-coach'))).json();
  assert.deepEqual(a, { ok: true, last_run: '2026-12-19T12:00:00.000Z', minutes_ago: 10, errors: 0, note: '' });
  assert.ok(!JSON.stringify(a).includes('pat'));
  assert.equal((await (await h(now + 3 * 3600e3)(req('/api/breakaway-coach'))).json()).ok, false, 'no run for three hours = not ok');
});

test('saved progress keeps the device time zone, and only a sane one', () => {
  assert.equal(clean({ tz: -300 }).tz, -300);
  assert.equal(clean({ tz: 840 }).tz, 840);
  assert.equal(clean({ tz: 0 }).tz, 0);
  for (const bad of [900, -721, 1.5, '60', null, NaN]) assert.equal('tz' in clean({ tz: bad }), false, String(bad));
});

test('the hourly sender: many buyers due in the same hour all get theirs, once, over the next hours', async () => {
  const buyers = mem(); const codes = mem(); const stateStore = mem(); const coach = mem();
  const N = 130;
  for (let i = 0; i < N; i += 1) {
    const email = `p${String(i).padStart(3, '0')}@example.test`;
    await recordBreakaway({ buyers, codes, email, sid: `cs_${i}`, lang: LANGS[i % LANGS.length] });
    await stateStore.setJSON(await stateKey(email), st({ tz: 0 }));
  }
  const got = [];
  const run = makeRun({ env: ENV, stores: () => ({ buyers, state: stateStore, coach }), fetchImpl: async (u, init) => { got.push(JSON.parse(init.body).to[0]); return new Response('{}', { status: 200 }); }, pause: 0 });
  const now = at('2026-12-19T08:00:00Z');
  const first = await run(now);
  assert.equal(first.buyers, N);
  assert.equal(first.due, N);
  assert.equal(first.sent, 40, 'at most 40 in one hour');
  assert.match(first.note, /the rest next hour/);
  for (let h = 1; h <= 4; h += 1) await run(now + h * 3600e3);
  assert.equal(got.length, N);
  assert.equal(new Set(got).size, N, 'nobody twice');
  assert.equal((await run(now + 5 * 3600e3)).sent, 0);
});

test('first-day reminder: once, three days after buying, in the morning, with the gift code and a link that opens', async () => {
  const bought = at('2026-12-10T10:00:00Z');
  const w = await world({ lang: 'en', state: null, bought });
  const when = [];
  for (let h = 0; h < 12 * 24; h += 1) { const o = await w.run(bought + h * 3600e3); if (o.sent) when.push(h); }
  assert.deepEqual(when, [76], 'three days later, at 08:00 where an English-language buyer most likely is (14:00 UTC)');
  assert.equal(w.sent.length, 1);
  const m = w.sent[0];
  assert.equal(m.body.subject, 'BREAKAWAY: Pick your first day');
  assert.match(m.key, /^bk-coach\/[0-9a-f]{16}\/pick$/);
  assert.ok(m.body.html.includes(w.rec.code), 'the gift code is in it');
  assert.match(m.body.html, /about 55–60 minutes/);
  assert.match(m.body.html, /It is the only reminder/);
  assert.match(m.body.headers['List-Unsubscribe'], /\/breakaway\/emails\?l=en&t=/);
  const link = m.body.html.match(/href="(https:\/\/elitehockeydrills\.com\/breakaway\/program[^"]+)"/)[1].replace(/&amp;/g, '&');
  const open = await program({ env: ENV, sealed: {}, stores: () => ({ buyers: w.buyers, codes: w.codes }) })(req(link.replace('https://elitehockeydrills.com', '')));
  assert.notEqual(open.status, 403);
});

test('first-day reminder: not when a first day is set, they already train, they stopped the emails, or it is too late', async () => {
  const bought = at('2026-12-10T10:00:00Z');
  const now = bought + 76 * 3600e3;
  const rec = { t: bought };
  assert.equal(pickDue(rec, null, null, 'en', now), true);
  assert.equal(pickDue(rec, null, null, 'en', now - 5 * 3600e3), false, '71 hours: too early');
  assert.equal(pickDue(rec, null, null, 'en', now - 3600e3), false, '07:00 where they are');
  assert.equal(pickDue(rec, null, null, 'en', bought + 10 * 864e5 + 4 * 3600e3), false, 'ten days: too late');
  assert.equal(pickDue(rec, st({ start: '2027-01-05' }), null, 'en', now), false, 'a first day is set');
  assert.equal(pickDue(rec, null, st({ start: '2027-01-05' }), 'en', now), false, 'the player with the gift code set one');
  assert.equal(pickDue(rec, st({ start: '', done: { w1s0: true } }), null, 'en', now), false, 'training without a first day');
  assert.equal(pickDue(rec, st({ start: '', tests: { broad: { a: '200' } } }), null, 'en', now), false, 'tested without a first day');
  assert.equal(pickDue(rec, st({ start: '', tz: 60 }), null, 'en', bought + 69 * 3600e3 + 3 * 3600e3), true, 'opened it but picked nothing: their own time zone is used');
  assert.equal(pickDue({}, null, null, 'en', now), false);
  const w = await world({ state: null, bought });
  await w.coach.setJSON('off:pat@example.test', { t: 1 });
  assert.equal((await w.run(now)).sent, 0, 'stopped');
});

test('first-day reminder builds in every language', () => {
  for (const l of LANGS) {
    const m = pickMail({ lang: l, level: null, code: 'BRK-AAAA-BBBB', link: 'https://x/open', stopLink: 'https://x/stop' });
    for (const part of [m.subject, m.html, m.text]) assert.ok(!/\{\w+\}|undefined|NaN/.test(part), `${l}`);
    assert.ok(m.html.includes('BRK-AAAA-BBBB') && m.text.includes('BRK-AAAA-BBBB'), l);
    assert.ok(m.html.includes('href="https://x/open"') && m.html.includes('href="https://x/stop"'), l);
    assert.ok(m.subject.startsWith('BREAKAWAY: ') && m.subject.length < 80, l);
  }
});
