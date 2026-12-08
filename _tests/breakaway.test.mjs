// node --test _tests/breakaway.test.mjs — BREAKAWAY: price, payment page, thanks page, program
// access, gift codes, webhook. Stripe and Resend are fakes; storage is a Map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, LANGS, PRICE, XMAS_END, priceNow, seal, unseal, normCode, newCode, codeFor, recordBreakaway, ownsBreakaway, mailHtml, mailText } from '../netlify/lib/breakaway.mjs';
import { makeToken, COOKIE_NAME } from '../netlify/lib/paywall.mjs';
import { makeHandler as checkout } from '../netlify/functions/breakaway-checkout.mjs';
import { makeHandler as thanks } from '../netlify/functions/breakaway-thanks.mjs';
import { makeHandler as program } from '../netlify/functions/breakaway-program.mjs';
import { makeHandler as gift } from '../netlify/functions/breakaway-gift.mjs';

const ENV = { COOKIE_SECRET: 'test-secret', STRIPE_SECRET_KEY: 'sk_test' };
const mem = () => {
  const m = new Map();
  return {
    map: m,
    get: async (k, o) => { const v = m.get(k); if (v == null) return null; return o?.type === 'json' ? JSON.parse(v) : v; },
    setJSON: async (k, v) => { m.set(k, JSON.stringify(v)); },
    set: async (k, v) => { m.set(k, v); },
  };
};
const req = (url, init = {}) => new Request(`https://elitehockeydrills.com${url}`, init);

test('every language has every English key', () => {
  const keys = Object.keys(T.en);
  for (const l of LANGS) for (const k of keys) assert.ok(T[l][k] !== undefined && T[l][k] !== '', `${l}.${k}`);
});

test('the buyer is told what it is: off-ice, in the browser, what happens after paying', async () => {
  const fs = await import('node:fs');
  for (const l of LANGS) {
    const t = T[l];
    const x = (await import(`../netlify/lib/breakaway-i18n/page/${l}.mjs`)).default;
    for (const k of ['what', 'bandWhat', 'payDesc', 'thWeekly']) assert.ok(t[k].length > 30, `${l}.${k}`);
    assert.equal(t.faq.length, 8, `${l}: eight questions`);
    assert.equal(x.after.length, 3, `${l}: three steps after paying`);
    const page = fs.readFileSync(l === 'en' ? 'breakaway.html' : `${l}/breakaway.html`, 'utf8');
    const home = fs.readFileSync(l === 'en' ? 'index.html' : `${l}/index.html`, 'utf8');
    const plain = (h) => h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    assert.ok(plain(page).includes(t.what), `${l}: the line under the buy button is on the page (rebuild the page)`);
    assert.ok(plain(page).includes(x.afterH) && plain(page).includes(x.after[0]), `${l}: "after you pay" is on the page`);
    assert.ok(plain(page).includes(t.faq[2].q) && plain(page).includes(t.faq[6].a), `${l}: the two questions are on the page`);
    assert.ok(plain(home).includes(t.bandWhat), `${l}: the homepage says what BREAKAWAY is (run --band)`);
    assert.ok(home.includes('data-place="home_faq_breakaway"'), `${l}: the homepage question is there`);
  }
});

test('Christmas price until 31 Dec (Toronto), then the regular price', () => {
  assert.equal(priceNow('en', Date.parse('2026-12-31T23:00:00-05:00')).amount, 4900);
  assert.equal(priceNow('en', XMAS_END).amount, 6900);
  assert.equal(priceNow('cs', Date.parse('2026-12-10')).amount, PRICE.cs.xmas);
  assert.equal(priceNow('cs', Date.parse('2026-12-10')).cur, 'czk');
  assert.equal(priceNow('xx', Date.parse('2026-12-10')).cur, 'usd');
});

test('seal and unseal round-trip; wrong key fails', async () => {
  const text = '<!doctype html><p>Ä ř ы 🎄</p>'.repeat(5000);
  const s = await seal('k1', text);
  assert.equal(await unseal('k1', s), text);
  await assert.rejects(unseal('k2', s));
});

test('gift codes: format and normalising what people type', () => {
  const c = newCode();
  assert.match(c, /^BRK-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(normCode(c.toLowerCase().replace(/-/g, ' ')), c);
  assert.equal(normCode('brk7kq2m9xd'), 'BRK-7KQ2-M9XD');
  assert.equal(normCode('nope'), '');
});

test('payment page: right currency, price, language and metadata', async () => {
  let sent;
  const h = checkout({ env: ENV, now: () => Date.parse('2026-12-15'), stripeImpl: async (_k, _m, _p, params) => { sent = params; return { url: 'https://checkout.stripe.com/x' }; } });
  const r = await h(req('/api/breakaway-checkout?lang=sv&src=ig_bio'));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), 'https://checkout.stripe.com/x');
  assert.equal(sent['line_items[0][price_data][currency]'], 'sek');
  assert.equal(sent['line_items[0][price_data][unit_amount]'], '54900');
  assert.equal(sent.locale, 'sv');
  assert.equal(sent['line_items[0][price_data][product_data][description]'], T.sv.payDesc, 'the payment page says what it is');
  assert.equal(sent['metadata[kind]'], 'breakaway');
  assert.equal(sent['metadata[src]'], 'ig_bio');
  assert.match(sent.success_url, /\/breakaway\/thanks\?session_id=\{CHECKOUT_SESSION_ID\}$/);
  const after = checkout({ env: ENV, now: () => Date.parse('2027-01-02'), stripeImpl: async (_k, _m, _p, params) => { sent = params; return { url: 'u' }; } });
  await after(req('/api/breakaway-checkout?lang=en'));
  assert.equal(sent['line_items[0][price_data][unit_amount]'], '6900');
});

test('payment page error goes back to the sales page, nothing charged', async () => {
  const h = checkout({ env: ENV, stripeImpl: async () => { throw new Error('boom'); } });
  const r = await h(req('/api/breakaway-checkout?lang=de'));
  assert.match(r.headers.get('location'), /\/de\/breakaway\?pay=failed/);
});

const paid = (o = {}) => ({ id: 'cs_test_1', payment_status: 'paid', amount_total: 4900, currency: 'usd', customer_details: { email: 'Buyer@Example.com' }, metadata: { kind: 'breakaway', lang: 'cs', src: 'ig' }, ...o });

test('thanks page: records buyer once, shows code, sets cookie, GA purchase', async () => {
  const buyers = mem(), codes = mem();
  const h = thanks({ env: ENV, stripeImpl: async () => paid(), stores: () => ({ buyers, codes }) });
  const r = await h(req('/breakaway/thanks?session_id=cs_test_1'));
  const body = await r.text();
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), new RegExp(`^${COOKIE_NAME}=`));
  const rec = JSON.parse(buyers.map.get('buyer:buyer@example.com:breakaway'));
  assert.equal(rec.lang, 'cs');
  assert.ok(body.includes(rec.code));
  assert.ok(body.includes("gtag('event','purchase'"));
  assert.ok(body.includes('lang=cs'));
  assert.ok(body.includes('&amp;session_id=cs_test_1'), 'the open button also carries the payment id');
  assert.ok(body.includes(T.cs.thWeekly), 'says the weekly emails are coming');
  await h(req('/breakaway/thanks?session_id=cs_test_1'));
  assert.equal(JSON.parse(buyers.map.get('buyer:buyer@example.com:breakaway')).code, rec.code, 'same code on reload');
  assert.equal([...codes.map.keys()].length, 1);
});

test('thanks page: unpaid or other product shows no access', async () => {
  const buyers = mem(), codes = mem();
  for (const s of [paid({ payment_status: 'unpaid' }), paid({ metadata: { kind: 'gift' } })]) {
    const h = thanks({ env: ENV, stripeImpl: async () => s, stores: () => ({ buyers, codes }) });
    const r = await h(req('/breakaway/thanks?session_id=cs_test_1'));
    assert.equal(r.headers.get('set-cookie'), null);
  }
  assert.equal(buyers.map.size, 0);
});

test('program: locked without access, opens with link, cookie or gift code', async () => {
  const buyers = mem(), codes = mem();
  const sealed = { en: await seal(ENV.COOKIE_SECRET, '<html>EN PROGRAM</html>'), cs: await seal(ENV.COOKIE_SECRET, '<html>CS PROGRAM</html>') };
  const h = program({ env: ENV, sealed, stores: () => ({ buyers, codes }), stripeImpl: async () => { throw new Error('no'); } });
  let r = await h(req('/breakaway/program?lang=en'));
  assert.equal(r.status, 403);
  const rec = await recordBreakaway({ buyers, codes, email: 'a@b.c', sid: 'cs_1', lang: 'cs' });
  const tok = await makeToken(ENV.COOKIE_SECRET, 'a@b.c');
  r = await h(req(`/breakaway/program?lang=cs&t=${tok}`));
  assert.equal(r.status, 200);
  assert.equal(await r.text(), '<html>CS PROGRAM</html>');
  r = await h(req('/breakaway/program?lang=sv', { headers: { cookie: `${COOKIE_NAME}=${tok}` } }));
  assert.equal(await r.text(), '<html>EN PROGRAM</html>', 'falls back to English when a language is missing');
  const other = await makeToken(ENV.COOKIE_SECRET, 'x@y.z');
  r = await h(req(`/breakaway/program?t=${other}`));
  assert.equal(r.status, 403, 'a token for someone who did not buy does not open it');
  const gtok = await makeToken(ENV.COOKIE_SECRET, `code:${rec.code}`);
  r = await h(req('/breakaway/program?lang=cs', { headers: { cookie: `bk_gift=${gtok}` } }));
  assert.equal(r.status, 200);
  const fake = await makeToken(ENV.COOKIE_SECRET, 'code:BRK-AAAA-AAAA');
  r = await h(req('/breakaway/program', { headers: { cookie: `bk_gift=${fake}` } }));
  assert.equal(r.status, 403);
});

test('gift code: the thank-you page and the webhook come to the same code, even in the same moment', async () => {
  const buyers = mem(), codes = mem();
  const who = { buyers, codes, email: 'a@b.c', sid: 'cs_live_same', lang: 'en', secret: 's' };
  // both start before either has saved anything: the old random code gave two different codes here
  const [a, b] = await Promise.all([recordBreakaway(who), recordBreakaway(who)]);
  assert.equal(a.code, b.code);
  assert.match(a.code, /^BRK-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(codes.map.size, 1, 'one payment, one code');
  assert.equal(JSON.parse(buyers.map.get('buyer:a@b.c:breakaway')).code, a.code);
  assert.notEqual(await codeFor('s', 'cs_live_same'), await codeFor('other-secret', 'cs_live_same'), 'cannot be worked out without the secret');
  assert.notEqual(await codeFor('s', 'cs_live_same'), await codeFor('s', 'cs_live_other'));
});

test('a second payment with the same email gets its own gift code; the first one stays', async () => {
  const buyers = mem(), codes = mem();
  const who = { buyers, codes, email: 'a@b.c', lang: 'en', secret: 's' };
  const one = await recordBreakaway({ ...who, sid: 'cs_1' });
  const two = await recordBreakaway({ ...who, sid: 'cs_2' });
  assert.notEqual(one.code, two.code);
  assert.equal(codes.map.size, 2);
  assert.equal(JSON.parse(buyers.map.get('buyer:a@b.c:breakaway')).code, one.code, 'the first code is still the main one');
  assert.equal((await recordBreakaway({ ...who, sid: 'cs_2' })).code, two.code, 'the second thank-you page shows its own code on reload');
  assert.equal((await recordBreakaway({ ...who, sid: 'cs_1' })).code, one.code);
  assert.equal(codes.map.size, 2, 'reloads make no new codes');
  const h = gift({ env: ENV, codesStore: () => codes });
  for (const c of [one.code, two.code]) {
    const fd = new FormData(); fd.set('c', c); fd.set('l', 'en');
    assert.equal((await h(req('/redeem-breakaway', { method: 'POST', body: fd }))).status, 303, 'both codes open the program');
  }
});

test('program: the button on the thank-you page opens it even if the saved record cannot be read', async () => {
  const codes = mem();
  const blind = { get: async () => null, setJSON: async () => {} }; // storage that never answers
  const sealed = { en: await seal(ENV.COOKIE_SECRET, '<html>EN PROGRAM</html>') };
  const h = program({ env: ENV, sealed, stores: () => ({ buyers: blind, codes }), stripeImpl: async () => paid({ metadata: { kind: 'breakaway', lang: 'en' } }) });
  const tok = await makeToken(ENV.COOKIE_SECRET, 'buyer@example.com');
  let r = await h(req(`/breakaway/program?lang=en&t=${tok}`));
  assert.equal(r.status, 403, 'the link alone is not enough when the record is missing');
  r = await h(req(`/breakaway/program?lang=en&t=${tok}&session_id=cs_test_1`));
  assert.equal(r.status, 200);
  assert.equal(await r.text(), '<html>EN PROGRAM</html>');
});

test('redeem: good code sets the gift cookie and opens the program; bad code does not', async () => {
  const buyers = mem(), codes = mem();
  const rec = await recordBreakaway({ buyers, codes, email: 'a@b.c', sid: 'cs_1', lang: 'en' });
  const h = gift({ env: ENV, codesStore: () => codes });
  const fd = new FormData(); fd.set('c', rec.code.toLowerCase()); fd.set('l', 'de');
  let r = await h(req('/redeem-breakaway', { method: 'POST', body: fd }));
  assert.equal(r.status, 303);
  assert.match(r.headers.get('location'), /\/breakaway\/program\?lang=de$/);
  assert.match(r.headers.get('set-cookie'), /^bk_gift=/);
  const bad = new FormData(); bad.set('c', 'BRK-ZZZZ-ZZZZ');
  r = await h(req('/redeem-breakaway', { method: 'POST', body: bad }));
  assert.equal(r.status, 404);
  r = await h(req(`/breakaway/card?c=${rec.code}&l=fi`));
  assert.ok((await r.text()).includes(rec.code));
});

test("owner's code: opens the program on any device without a sale; only its hash is in the code", async () => {
  const { createHash } = await import('node:crypto');
  const OWN = 'BRK-OWNR-TEST';
  const sha = createHash('sha256').update(OWN).digest('hex');
  const buyers = mem(), codes = mem();
  const g = gift({ env: ENV, codesStore: () => codes, ownerSha: sha });
  const fd = new FormData(); fd.set('c', 'brk ownr test'); fd.set('l', 'en');
  let r = await g(req('/redeem-breakaway', { method: 'POST', body: fd }));
  assert.equal(r.status, 303);
  const ck = r.headers.get('set-cookie').split(';')[0];
  const sealed = { en: await seal(ENV.COOKIE_SECRET, '<html>EN PROGRAM</html>') };
  const p = program({ env: ENV, sealed, stores: () => ({ buyers, codes }), ownerSha: sha });
  r = await p(req('/breakaway/program?lang=en', { headers: { cookie: ck } }));
  assert.equal(r.status, 200);
  assert.equal(codes.map.size, 0, 'nothing written to the gift-code store');
  assert.ok(!(await import('node:fs')).readFileSync(new URL('../netlify/lib/breakaway.mjs', import.meta.url), 'utf8').match(/BRK-[A-Z0-9]{4}-[A-Z0-9]{4}/), 'no plain code in the public code');
  const other = gift({ env: ENV, codesStore: () => codes });
  r = await other(req('/redeem-breakaway', { method: 'POST', body: fd }));
  assert.equal(r.status, 404, 'a code that only matches a different hash does not open it');
});

test('email: link and gift code in the buyer language', () => {
  const h = mailHtml('de', 'https://x/breakaway/program?lang=de&t=1', 'BRK-AAAA-BBBB');
  assert.ok(h.includes('BRK-AAAA-BBBB') && h.includes('lang=de'));
  assert.ok(mailText('en', 'L', 'C').includes('L'));
});

test('seal endpoint: encrypts on POST, GET says which languages open (no content)', async () => {
  const { makeHandler: sealH } = await import('../netlify/functions/seal.mjs');
  const h0 = sealH({ env: ENV, sealed: {} });
  const r = await h0(req('/api/seal', { method: 'POST', body: '<html>SECRET</html>' }));
  const box = await r.text();
  assert.equal(await unseal(ENV.COOKIE_SECRET, box), '<html>SECRET</html>');
  const h = sealH({ env: ENV, sealed: { en: box, cs: 'garbage' } });
  const st = await (await h(req('/api/seal'))).json();
  assert.deepEqual(st.en, { ok: true, chars: 19 });
  assert.equal(st.cs.ok, false);
  assert.equal(st.ru.why, 'missing');
  assert.ok(!JSON.stringify(st).includes('SECRET'));
});

// ---- progress that follows the buyer's access, and the calendar file ----
import { makeHandler as stateFn, clean as cleanState } from '../netlify/functions/breakaway-state.mjs';
import icsFn, { build as buildIcs } from '../netlify/functions/breakaway-ics.mjs';

test('state: needs access; saves and returns a buyer\'s progress; a gift code has its own', async () => {
  const buyers = mem(), codes = mem(), state = mem();
  const h = stateFn({ env: ENV, stores: () => ({ buyers, codes, state }) });
  let r = await h(req('/api/breakaway-state'));
  assert.equal(r.status, 401);
  const stranger = await makeToken(ENV.COOKIE_SECRET, 'x@y.z');
  r = await h(req('/api/breakaway-state', { headers: { cookie: `${COOKIE_NAME}=${stranger}` } }));
  assert.equal(r.status, 401, 'a signed cookie for someone who did not buy is not enough');

  const rec = await recordBreakaway({ buyers, codes, email: 'a@b.c', sid: 'cs_1', lang: 'en' });
  const ck = `${COOKIE_NAME}=${await makeToken(ENV.COOKIE_SECRET, 'a@b.c')}`;
  r = await h(req('/api/breakaway-state', { headers: { cookie: ck } }));
  assert.deepEqual(await r.json(), { state: null });

  const now = Date.now();
  const mine = { level: 2, start: '2026-12-19', done: { w1s0: true }, doneAt: { w1s0: '2026-12-19' }, tests: { broad: { a: '212' } }, ts: { level: now, 'd:w1s0': now, 't:broad.a': now } };
  r = await h(req('/api/breakaway-state', { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify(mine) }));
  assert.equal(r.status, 200);
  r = await h(req('/api/breakaway-state', { headers: { cookie: ck } }));
  assert.deepEqual((await r.json()).state, mine);
  assert.ok(![...state.map.keys()].some((k) => k.includes('a@b.c')), 'the email is not in the storage key');

  r = await h(req('/api/breakaway-state', { method: 'PUT', headers: { cookie: ck, 'content-type': 'text/plain' }, body: '{}' }));
  assert.equal(r.status, 415);
  r = await h(req('/api/breakaway-state', { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: 'x'.repeat(20000) }));
  assert.equal(r.status, 413);

  const gift = `bk_gift=${await makeToken(ENV.COOKIE_SECRET, `code:${rec.code}`)}`;
  r = await h(req('/api/breakaway-state', { headers: { cookie: gift } }));
  assert.deepEqual(await r.json(), { state: null }, 'the gift code holder starts empty, not with the buyer\'s numbers');
});

test('state: only the known fields are kept', () => {
  const c = cleanState({ level: 9, start: 'tomorrow', done: { w1s0: 1, '<x>': 1 }, doneAt: { w1s0: 'nope' }, tests: { broad: { a: '212.5', b: 'x'.repeat(40), c: 1 }, 'BAD KEY': { a: 1 } }, ts: { level: 5, hack: 5, 'd:w1s0': -1 }, extra: 'x' });
  assert.deepEqual(c, { level: null, start: '', done: { w1s0: true }, doneAt: {}, tests: { broad: { a: '212.5', b: 'xxxxxxxxxxxx' } }, ts: { level: 5 } });
});

test('calendar file: 19 sessions and the retest on the right days, in the buyer language', async () => {
  const ics = buildIcs('2026-12-19', 'en', { stamp: new Date(Date.UTC(2026, 11, 7)) });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 20);
  assert.match(ics, /DTSTART;VALUE=DATE:20261219\r\nDTEND;VALUE=DATE:20261220\r\nSUMMARY:BREAKAWAY · Session 1: ACCELERATION \+ LEGS/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270129\r\nDTEND;VALUE=DATE:20270130\r\nSUMMARY:BREAKAWAY · Retest · Day 42/);
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, `line too long: ${line}`);
  let r = await icsFn(req('/api/breakaway-ics?start=2026-12-19&lang=ru'));
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/calendar/);
  assert.match(await r.text(), /BEGIN:VCALENDAR/);
  r = await icsFn(req('/api/breakaway-ics?start=soon'));
  assert.equal(r.status, 400);
});
