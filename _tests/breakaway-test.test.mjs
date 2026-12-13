// node --test _tests/breakaway-test.test.mjs — the free Day 1 test by email: the sign-up, the
// email in six languages, the two reminders (who gets which one and when), the stop page, the
// count in the owner's feed and the box on the sales page.
// Resend is a fake; storage is a Map; the clock is passed in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LANGS, PRICE, XMAS_END, recordBreakaway } from '../netlify/lib/breakaway.mjs';
import { makeToken } from '../netlify/lib/paywall.mjs';
import { STOP_PREFIX as COACH_STOP } from '../netlify/lib/breakaway-coach.mjs';
import { X, STOP_PREFIX, STOP_PATH, DAY_CAP, KEEP, cleanEmail, remindDue, testMail, remindMail, stopLinkFor } from '../netlify/lib/breakaway-test.mjs';
import { makeHandler } from '../netlify/functions/breakaway-test.mjs';
import { makeRun } from '../netlify/functions/breakaway-test-remind.mjs';
import { makeHandler as sales } from '../netlify/functions/breakaway-sales.mjs';
import { dayKey } from '../netlify/functions/breakaway-hit.mjs';
import { PAGE_T } from '../_breakaway_page.mjs';

const ENV = { COOKIE_SECRET: 'test-secret', RESEND_API_KEY: 're_test', STRIPE_SECRET_KEY: 'sk_test' };
const SITE = 'https://elitehockeydrills.com';
const mem = () => {
  const m = new Map();
  let v = 0;
  return {
    map: m,
    get: async (k, o) => { const x = m.get(k); if (x == null) return null; return o?.type === 'json' ? JSON.parse(x) : x; },
    getWithMetadata: async (k, o) => { const x = m.get(k); if (x == null) return null; return { data: o?.type === 'json' ? JSON.parse(x) : x, etag: `e${v}` }; },
    setJSON: async (k, x) => { m.set(k, JSON.stringify(x)); v += 1; return { modified: true }; },
    delete: async (k) => { m.delete(k); },
    list: async ({ prefix = '' } = {}) => ({ blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, etag: 'x' })), directories: [] }),
  };
};
const at = (iso) => Date.parse(iso);
const post = (body, { origin = SITE, ua = 'Mozilla/5.0 (iPhone)' } = {}) => new Request(`${SITE}/api/breakaway-test`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { origin } : {}), 'user-agent': ua }, body: typeof body === 'string' ? body : JSON.stringify(body),
});
// One made-up world: the sign-up function, the hourly sender, and a fake Resend that records what it got.
function world({ now = at('2026-12-11T15:00:00Z'), env = ENV } = {}) {
  const store = mem(); const buyers = mem(); const codes = mem();
  const sent = [];
  const box = { fail: false, now };
  const fetchImpl = async (url, init) => {
    if (box.fail) return new Response('boom', { status: 500 });
    sent.push({ url, key: init.headers['Idempotency-Key'], body: JSON.parse(init.body) });
    return new Response('{"id":"x"}', { status: 200 });
  };
  const handler = makeHandler({ env, store: () => store, fetchImpl, clock: () => box.now });
  const run = makeRun({ env, stores: () => ({ buyers, test: store }), fetchImpl, pause: 0 });
  return { store, buyers, codes, sent, box, handler, run };
}
const ask = async (w, body, opts) => { const r = await w.handler(post({ lang: 'en', src: 'ad_carousel', tz: -300, ...body }, opts)); return { status: r.status, j: await r.json() }; };

test('every language has every text, with the same placeholders', () => {
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
  const walk = (a, b, path) => {
    for (const k of Object.keys(a)) {
      assert.ok(b[k] !== undefined && b[k] !== '', `${path}${k}`);
      if (Array.isArray(a[k])) { assert.equal(b[k].length, a[k].length, `${path}${k} length`); continue; }
      if (typeof a[k] === 'object') { walk(a[k], b[k], `${path}${k}.`); continue; }
      assert.equal(ph(b[k]), ph(a[k]), `placeholders ${path}${k}`);
    }
  };
  for (const l of LANGS) { walk(X.en, X[l], `${l}.`); assert.equal(X[l].how.length, 4); }
  // the box on the page
  for (const l of LANGS) for (const k of Object.keys(PAGE_T.en).filter((q) => q.startsWith('t1'))) {
    assert.ok(PAGE_T[l][k], `${l}.${k}`);
    assert.equal(ph(PAGE_T[l][k]), ph(PAGE_T.en[k]), `placeholders ${l}.${k}`);
  }
});

test('the email: four tests, the price of the day, the links with their names, a stop link', async () => {
  for (const l of LANGS) {
    const stopLink = await stopLinkFor(ENV.COOKIE_SECRET, SITE, l, 'pat@example.test');
    const m = testMail({ lang: l, origin: SITE, stopLink, now: at('2026-12-11T15:00:00Z') });
    assert.equal(m.subject, X[l].s);
    for (const part of [m.html, m.text]) {
      assert.ok(!/\{\w+\}/.test(part), `${l}: a placeholder was left`);
      assert.ok(!/undefined|NaN/.test(part), `${l}: undefined in the email`);
      assert.ok(part.includes('?src=email_day1'), l);
      assert.ok(part.includes(STOP_PATH), l);
    }
    for (const how of X[l].how) assert.ok(m.text.includes(how), `${l}: a test is missing`);
    assert.ok(m.text.includes(PRICE[l].xl) && m.text.includes(PRICE[l].rl), `${l}: both prices before 1 Jan`);
    assert.ok(m.text.includes(X[l].whyX), l);
    // after the Christmas price: the regular price only, and no word about reminders
    const later = testMail({ lang: l, origin: SITE, stopLink, now: XMAS_END + 1000 });
    assert.ok(later.text.includes(PRICE[l].rl) && !later.text.includes(X[l].whyX), `${l}: after 1 Jan`);
    if (PRICE[l].xl !== PRICE[l].rl) assert.ok(!later.text.includes(PRICE[l].xl), `${l}: no Christmas price after 1 Jan`);
    const path = l === 'en' ? '/breakaway?' : `/${l}/breakaway?`;
    assert.ok(m.text.includes(`${SITE}${path}src=email_day1`), `${l}: the page in the right language`);
  }
  for (const l of LANGS) for (const id of ['r1', 'r2']) {
    const m = remindMail({ lang: l, id, origin: SITE, stopLink: `${SITE}${STOP_PATH}?t=x`, now: at('2026-12-19T15:00:00Z') });
    assert.ok(m.subject.startsWith('BREAKAWAY: '));
    for (const part of [m.subject, m.html, m.text]) assert.ok(!/\{\w+\}|undefined/.test(part), `${l} ${id}`);
    assert.ok(m.text.includes(`src=email_day1_${id}`), `${l} ${id}: link name`);
    assert.ok(!/src=[a-z0-9_]*(test|check)/.test(m.text), `${l} ${id}: the morning summary drops link names with test or check`);
    assert.ok(m.text.includes(PRICE[l].rl), `${l} ${id}: says the regular price`);
  }
});

test('asking for the test: one email, the address remembered, counted by link', async () => {
  const w = world();
  const r = await ask(w, { email: '  Pat@Example.TEST ' });
  assert.deepEqual([r.status, r.j], [200, { ok: true }]);
  assert.equal(w.sent.length, 1);
  const b = w.sent[0].body;
  assert.deepEqual(b.to, ['pat@example.test']);
  assert.equal(b.subject, X.en.s);
  assert.equal(b.reply_to, 'elitehockeydrills@gmail.com');
  assert.ok(b.headers['List-Unsubscribe'].includes(STOP_PATH));
  const lead = JSON.parse(w.store.map.get('lead:pat@example.test'));
  assert.deepEqual({ lang: lead.lang, src: lead.src, tz: lead.tz, t: lead.t }, { lang: 'en', src: 'ad_carousel', tz: -300, t: w.box.now });
  assert.equal(lead.sent.t1, w.box.now);
  assert.deepEqual(JSON.parse(w.store.map.get(dayKey(w.box.now))), { '15|en|ad_carousel': 1 });

  // pressed again the same day: no second email, no second count
  w.box.now += 3600e3;
  assert.deepEqual((await ask(w, { email: 'pat@example.test' })).j, { ok: true });
  assert.equal(w.sent.length, 1);
  // two days later they ask again: sent again, counted once, the first day kept
  w.box.now += 2 * 864e5;
  await ask(w, { email: 'pat@example.test', lang: 'cs' });
  assert.equal(w.sent.length, 2);
  assert.equal(w.sent[1].body.subject, X.cs.s);
  const again = JSON.parse(w.store.map.get('lead:pat@example.test'));
  assert.equal(again.t, at('2026-12-11T15:00:00Z'));
  assert.equal(again.lang, 'cs');
  assert.equal([...w.store.map.keys()].filter((k) => k.startsWith('d:')).length, 1);
});

test('what is refused: bad addresses, other sites, robots, a flood, a failed send', async () => {
  const w = world();
  for (const email of ['', 'pat', 'pat@', 'pat@example', 'a b@example.test', 'pat@example.test, x@example.test', `${'a'.repeat(120)}@example.test`]) {
    const r = await ask(w, { email });
    assert.deepEqual([r.status, r.j.why], [400, 'email'], email);
  }
  assert.equal(cleanEmail('Pat.O+hockey@Example.co.uk'), 'pat.o+hockey@example.co.uk');
  assert.equal((await ask(w, { email: 'pat@example.test' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await ask(w, { email: 'pat@example.test' }, { origin: '' })).status, 403);
  assert.equal((await w.handler(post('not json'))).status, 400);
  assert.equal((await w.handler(post(JSON.stringify({ email: 'pat@example.test', pad: 'x'.repeat(700) })))).status, 400);
  // a robot: thanked, nothing sent, nothing stored
  assert.deepEqual((await ask(w, { email: 'pat@example.test', hp: 'http://spam' })).j, { ok: true });
  assert.deepEqual((await ask(w, { email: 'pat@example.test' }, { ua: 'Googlebot/2.1' })).j, { ok: true });
  assert.equal(w.sent.length, 0);
  assert.equal(w.store.map.size, 0);
  // Resend is down: the visitor is told, and the address is not stored
  w.box.fail = true;
  const f = await ask(w, { email: 'pat@example.test' });
  assert.deepEqual([f.status, f.j.why], [502, 'send']);
  assert.equal(w.store.map.size, 0);
  w.box.fail = false;
  // no more than DAY_CAP new addresses a day
  await w.store.setJSON(dayKey(w.box.now), { '15|en|site': DAY_CAP });
  const c = await ask(w, { email: 'new@example.test' });
  assert.deepEqual([c.status, c.j.why], [429, 'busy']);
  assert.equal(w.sent.length, 0);
  // switched off, or not set up
  assert.equal((await ask(world({ env: { ...ENV, BREAKAWAY_TEST_OFF: '1' } }), { email: 'pat@example.test' })).status, 503);
  assert.equal((await ask(world({ env: { COOKIE_SECRET: 'x' } }), { email: 'pat@example.test' })).status, 503);
  assert.equal((await w.handler(new Request(`${SITE}/api/breakaway-test`, { method: 'PUT' }))).status, 405);
});

test('which reminder is due, and when', () => {
  const lead = (iso, o = {}) => ({ t: at(iso), lang: 'en', tz: -300, sent: { t1: at(iso) }, ...o }); // Toronto
  const due = (l, iso) => remindDue(l, at(iso));
  const early = lead('2026-12-11T15:00:00Z');
  assert.equal(due(early, '2026-12-18T15:00:00Z'), null); // the day before
  assert.equal(due(early, '2026-12-19T13:59:00Z'), null); // 08:59 in Toronto
  assert.equal(due(early, '2026-12-19T14:00:00Z'), 'r1'); // 09:00 in Toronto
  assert.equal(due(early, '2026-12-20T00:59:00Z'), 'r1'); // 19:59
  assert.equal(due(early, '2026-12-20T01:00:00Z'), null); // 20:00: too late
  assert.equal(due(early, '2026-12-20T15:00:00Z'), null); // only on the day itself
  assert.equal(due({ ...early, sent: { r1: 1 } }, '2026-12-19T15:00:00Z'), null);
  assert.equal(due(early, '2026-12-30T15:00:00Z'), 'r2');
  assert.equal(due({ ...early, sent: { r1: 1, r2: 1 } }, '2026-12-30T15:00:00Z'), null);
  assert.equal(due(early, '2026-12-31T15:00:00Z'), null);
  // asked later: three days after; never on 24 or 25 Dec; none after 27 Dec
  assert.equal(due(lead('2026-12-18T15:00:00Z'), '2026-12-21T15:00:00Z'), 'r1');
  assert.equal(due(lead('2026-12-18T15:00:00Z'), '2026-12-19T15:00:00Z'), null);
  assert.equal(due(lead('2026-12-21T15:00:00Z'), '2026-12-24T15:00:00Z'), null);
  assert.equal(due(lead('2026-12-21T15:00:00Z'), '2026-12-26T15:00:00Z'), 'r1');
  assert.equal(due(lead('2026-12-22T15:00:00Z'), '2026-12-25T15:00:00Z'), null);
  assert.equal(due(lead('2026-12-22T15:00:00Z'), '2026-12-26T15:00:00Z'), 'r1');
  assert.equal(due(lead('2026-12-24T15:00:00Z'), '2026-12-27T15:00:00Z'), 'r1');
  assert.equal(due(lead('2026-12-25T15:00:00Z'), '2026-12-28T15:00:00Z'), null);
  assert.equal(due(lead('2026-12-28T15:00:00Z'), '2026-12-30T15:00:00Z'), 'r2');
  assert.equal(due(lead('2026-12-29T15:00:00Z'), '2026-12-30T15:00:00Z'), null); // asked the day before: left alone
  assert.equal(due(lead('2026-12-29T15:00:00Z'), '2027-01-01T15:00:00Z'), null);
  // no time zone from the page: a guess by language (Czech = Prague, 09:00 is 08:00 UTC)
  const cz = { t: at('2026-12-11T15:00:00Z'), lang: 'cs', tz: null, sent: {} };
  assert.equal(due(cz, '2026-12-19T07:59:00Z'), null);
  assert.equal(due(cz, '2026-12-19T08:00:00Z'), 'r1');
  assert.equal(remindDue(null, at('2026-12-19T15:00:00Z')), null);
});

test('the hourly sender: each reminder once, in the language of the person, never to buyers or people who stopped', async () => {
  const w = world();
  await ask(w, { email: 'pat@example.test' });
  await ask(w, { email: 'jana@example.test', lang: 'cs', tz: 60 });
  await ask(w, { email: 'stop@example.test' });
  await ask(w, { email: 'buyer@example.test' });
  assert.equal(w.sent.length, 4);
  await w.store.setJSON('off:stop@example.test', { t: 1 });
  await recordBreakaway({ buyers: w.buyers, codes: w.codes, email: 'buyer@example.test', sid: 'cs_1', lang: 'en', secret: 'x' });

  let out = await w.run(at('2026-12-18T15:00:00Z'));
  assert.deepEqual([out.ok, out.leads, out.sent], [true, 4, 0]);
  out = await w.run(at('2026-12-19T15:00:00Z')); // 10:00 Toronto, 16:00 Prague
  assert.deepEqual([out.ok, out.due, out.sent, out.errors], [true, 2, 2, 0]);
  const r1 = w.sent.slice(4);
  assert.deepEqual(r1.map((m) => m.body.to[0]).sort(), ['jana@example.test', 'pat@example.test']);
  assert.equal(r1.find((m) => m.body.to[0] === 'jana@example.test').body.subject, `BREAKAWAY: ${X.cs.r1.s}`);
  assert.ok(r1.every((m) => m.body.text.includes('src=email_day1_r1') && m.body.headers['List-Unsubscribe'].includes(STOP_PATH)));
  // the next hour: nothing twice
  out = await w.run(at('2026-12-19T16:00:00Z'));
  assert.equal(out.sent, 0);
  assert.equal(w.sent.length, 6);
  // 30 Dec: the last one
  out = await w.run(at('2026-12-30T15:00:00Z'));
  assert.equal(out.sent, 2);
  assert.ok(w.sent.slice(6).every((m) => m.body.text.includes('src=email_day1_r2')));
  out = await w.run(at('2026-12-30T16:00:00Z'));
  assert.equal(out.sent, 0);
  assert.equal(JSON.parse(w.store.map.get('beat')).ok, true);

  // 45 days after asking the address is deleted, with its "stopped" note
  out = await w.run(at('2026-12-11T15:00:00Z') + KEEP + 3600e3);
  assert.equal(out.removed, 4);
  assert.deepEqual([...w.store.map.keys()].filter((k) => k.startsWith('lead:') || k.startsWith('off:')), []);
});

test('the hourly sender: a failed send is tried again the next hour; the switch stops everything', async () => {
  const w = world();
  await ask(w, { email: 'pat@example.test' });
  w.box.fail = true;
  let out = await w.run(at('2026-12-19T15:00:00Z'));
  assert.deepEqual([out.ok, out.sent, out.errors], [false, 0, 1]);
  assert.equal(JSON.parse(w.store.map.get('lead:pat@example.test')).sent.r1, undefined);
  w.box.fail = false;
  out = await w.run(at('2026-12-19T16:00:00Z'));
  assert.deepEqual([out.ok, out.sent], [true, 1]);

  const off = world({ env: { ...ENV, BREAKAWAY_TEST_OFF: '1' } });
  await off.store.setJSON('lead:pat@example.test', { t: at('2026-12-11T15:00:00Z'), lang: 'en', tz: -300, sent: {} });
  out = await off.run(at('2026-12-19T15:00:00Z'));
  assert.deepEqual([out.sent, out.note], [0, 'switched off']);
});

test('the stop page: opening the link stops nothing, the button does, and it can be undone', async () => {
  const w = world();
  await ask(w, { email: 'pat@example.test' });
  const link = w.sent[0].body.headers['List-Unsubscribe'].slice(1, -1);
  assert.ok(link.startsWith(`${SITE}${STOP_PATH}?l=en&t=`));
  let r = await w.handler(new Request(link));
  assert.equal(r.status, 200);
  assert.ok((await r.text()).includes(X.en.stopH));
  assert.equal(w.store.map.has('off:pat@example.test'), false);
  r = await w.handler(new Request(link, { method: 'POST', body: 'List-Unsubscribe=One-Click' }));
  assert.ok((await r.text()).includes(X.en.offH));
  assert.equal(w.store.map.has('off:pat@example.test'), true);
  assert.equal((await w.run(at('2026-12-19T15:00:00Z'))).sent, 0);
  r = await w.handler(new Request(link, { method: 'POST', body: 'on=1' }));
  assert.ok((await r.text()).includes(X.en.onH));
  assert.equal(w.store.map.has('off:pat@example.test'), false);
  // a wrong link, or the stop link of the weekly emails: nothing happens
  for (const t of ['nope', await makeToken(ENV.COOKIE_SECRET, COACH_STOP + 'pat@example.test'), await makeToken(ENV.COOKIE_SECRET, 'pat@example.test')]) {
    r = await w.handler(new Request(`${SITE}${STOP_PATH}?l=en&t=${t}`, { method: 'POST' }));
    assert.equal(r.status, 400);
  }
  assert.equal(w.store.map.has('off:pat@example.test'), false);
  assert.ok(STOP_PREFIX !== COACH_STOP);
  // in the visitor's language
  r = await w.handler(new Request(link.replace('l=en', 'l=de')));
  assert.ok((await r.text()).includes(X.de.stopH));
});

test('is the sender alive, and the count in the owner’s feed (no addresses)', async () => {
  const w = world();
  let r = await (await w.handler(new Request(`${SITE}/api/breakaway-test`))).json();
  assert.equal(r.ok, false);
  await ask(w, { email: 'pat@example.test' });
  await w.run(w.box.now);
  r = await (await w.handler(new Request(`${SITE}/api/breakaway-test`))).json();
  assert.deepEqual([r.ok, r.minutes_ago], [true, 0]);
  assert.ok(!JSON.stringify(r).includes('@'));

  const crypto = await import('node:crypto');
  const key = 'k-test';
  const feed = sales({
    stripeImpl: async () => ({ data: [], has_more: false }), env: ENV, hits: () => mem(), tests: () => w.store,
    keySha: crypto.createHash('sha256').update(key).digest('hex'), now: () => w.box.now,
  });
  const j = await (await feed(new Request(`${SITE}/api/breakaway-sales`, { headers: { authorization: `Bearer ${key}` } }))).json();
  assert.deepEqual(j.tests, { '2026-12-11': { '15|en|ad_carousel': 1 } });
  assert.ok(!JSON.stringify(j).includes('@'));
});

test('the box is on the sales page in all six languages', () => {
  for (const l of LANGS) {
    const html = fs.readFileSync(new URL(`../${l === 'en' ? '' : `${l}/`}breakaway.html`, import.meta.url), 'utf8');
    assert.ok(html.includes('<form class="card t1 rv" id="t1"'), l);
    assert.ok(html.includes('href="#t1"'), `${l}: the line under the first button`);
    assert.ok(html.includes("fetch('/api/breakaway-test'"), l);
    const subject = X[l].s.replace(/&/g, '&amp;');
    assert.ok(html.includes(subject), `${l}: the "sent" line names the email's subject`);
    assert.ok(!/id="t1ok"[^>]*>[^<]*\{subject\}/.test(html), l);
  }
});
