// node --test _tests/breakaway-sales.test.mjs — the owner's morning summary: the page-open
// counter (/api/breakaway-hit) and the sales feed (/api/breakaway-sales). Stripe is a fake and
// storage is a Map that behaves like Netlify Blobs (a write can be made to fail when the record
// changed in between).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeHandler as hit, addHit, dayKey } from '../netlify/functions/breakaway-hit.mjs';
import { makeHandler as sales, row, LAUNCH } from '../netlify/functions/breakaway-sales.mjs';
import { makeHandler as checkout } from '../netlify/functions/breakaway-checkout.mjs';
import { LANGS } from '../netlify/lib/breakaway.mjs';

const blobs = () => {
  const m = new Map();
  let v = 0;
  return {
    map: m,
    getWithMetadata: async (k) => { const e = m.get(k); return e ? { data: JSON.parse(e.body), etag: e.etag } : null; },
    get: async (k) => { const e = m.get(k); return e ? JSON.parse(e.body) : null; },
    setJSON: async (k, val, o = {}) => {
      const e = m.get(k);
      if (o.onlyIfNew && e) return { modified: false };
      if (o.onlyIfMatch && (!e || e.etag !== o.onlyIfMatch)) return { modified: false };
      m.set(k, { body: JSON.stringify(val), etag: `e${++v}` });
      return { modified: true };
    },
    list: async ({ prefix }) => ({ blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }),
  };
};
const SITE = 'https://elitehockeydrills.com';
const NOON = Date.parse('2026-12-09T12:30:00Z');
const post = (body, headers = {}) => new Request(`${SITE}/api/breakaway-hit`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin: SITE, 'user-agent': 'Mozilla/5.0 (iPhone)', ...headers } });
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

test('a page open is counted per hour, language and link tag', async () => {
  const store = blobs();
  const h = hit({ store: () => store, now: () => NOON });
  for (const b of [{ lang: 'en', src: 'email_bk1_adults' }, { lang: 'en', src: 'email_bk1_adults' }, { lang: 'cs', src: 'ig_bio' }]) assert.equal((await h(post(b))).status, 204);
  assert.deepEqual(await store.get(dayKey(NOON)), { '12|en|email_bk1_adults': 2, '12|cs|ig_bio': 1 });
  assert.equal(dayKey(NOON), 'd:2026-12-09');
});

test('nothing about the visitor is stored, and junk is cleaned', async () => {
  const store = blobs();
  const h = hit({ store: () => store, now: () => NOON });
  await h(post({ lang: 'xx', src: 'Evil <script>&"', email: 'a@b.c', name: 'Somebody' }, { 'x-forwarded-for': '203.0.113.9', cookie: 'id=1' }));
  const saved = JSON.stringify([...store.map.values()]);
  assert.ok(saved.includes('12|en|evilscript'), saved);
  for (const bad of ['203.0.113', 'a@b.c', 'Somebody', 'iPhone', 'id=1']) assert.ok(!saved.includes(bad), bad);
});

test('robots, other sites and oversized bodies are not counted', async () => {
  const store = blobs();
  const h = hit({ store: () => store, now: () => NOON });
  await h(post({ lang: 'en', src: 'x' }, { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' }));
  await h(post({ lang: 'en', src: 'x' }, { origin: 'https://evil.example' }));
  await h(new Request(`${SITE}/api/breakaway-hit`, { method: 'POST', body: '{"lang":"en","src":"x"}', headers: { 'user-agent': 'Mozilla/5.0' } }));
  await h(post('x'.repeat(400)));
  await h(post('not json'));
  assert.equal(store.map.size, 0);
  assert.equal((await h(new Request(`${SITE}/api/breakaway-hit`))).status, 405);
});

test('two visitors in the same instant are both counted', async () => {
  const store = blobs();
  // the first write of the first visitor loses the race once
  const real = store.setJSON;
  let lost = 0;
  store.setJSON = async (k, v, o) => { if (lost++ === 0) { await real(k, { '12|en|site': 1 }, {}); return { modified: false }; } return real(k, v, o); };
  assert.equal(await addHit(store, { lang: 'en', src: 'site', now: NOON }), true);
  assert.deepEqual(await store.get(dayKey(NOON)), { '12|en|site': 2 });
});

test('a flood of made-up link tags cannot grow one day without end', async () => {
  const store = blobs();
  for (let i = 0; i < 620; i++) await addHit(store, { lang: 'en', src: `junk${i}`, now: NOON });
  const day = await store.get(dayKey(NOON));
  assert.equal(Object.keys(day).length, 601);
  assert.equal(day['12|en|other'], 20);
});

const session = (o = {}) => ({
  id: 'cs_live_a1B2c3D4e5F6g7H8', created: 1796700000, status: 'complete', payment_status: 'paid', amount_total: 4900, currency: 'usd',
  total_details: { amount_discount: 0 }, metadata: { kind: 'breakaway', src: 'email_bk1_adults', lang: 'en', price: 'xmas', place: 'hero' },
  customer_details: { email: 'buyer@example.com', name: 'Real Name', address: { country: 'CA' } },
  payment_intent: { id: 'pi_1', latest_charge: { created: 1796700300, amount_refunded: 0, balance_transaction: { amount: 17995, fee: 842, net: 17153, currency: 'aed' } } },
  ...o,
});

test('the feed needs the key, and says nothing without it', async () => {
  const h = sales({ stripeImpl: async () => { throw new Error('must not be called'); }, env: {}, hits: blobs, keySha: await sha('right-key') });
  for (const headers of [{}, { authorization: 'Bearer wrong' }, { authorization: 'right-key' }]) {
    const r = await h(new Request(`${SITE}/api/breakaway-sales`, { headers }));
    assert.equal(r.status, 401);
    assert.deepEqual(await r.json(), { error: 'no access' });
  }
  assert.equal((await h(new Request(`${SITE}/api/breakaway-sales`, { method: 'POST', headers: { authorization: 'Bearer right-key' } }))).status, 405);
});

test('the feed lists BREAKAWAY payment pages with their source and no personal details', async () => {
  const store = blobs();
  await addHit(store, { lang: 'en', src: 'ig_bio', now: NOON });
  const asked = [];
  const stripeImpl = async (key, method, path) => {
    asked.push(path);
    return { has_more: true, data: [session(), session({ id: 'cs_live_gift00000001', metadata: { kind: 'gift' } }), session({ id: 'cs_live_open00000002', status: 'expired', payment_status: 'unpaid', payment_intent: null, customer_details: null, metadata: { kind: 'breakaway', src: 'site', lang: 'de', bot: '1' } })] };
  };
  const h = sales({ stripeImpl, env: { STRIPE_SECRET_KEY: 'sk' }, hits: () => store, keySha: await sha('k'), now: () => NOON });
  const r = await h(new Request(`${SITE}/api/breakaway-sales`, { headers: { authorization: 'Bearer k' } }));
  assert.equal(r.status, 200);
  const text = await r.text();
  for (const bad of ['buyer@example.com', 'Real Name', 'pi_1']) assert.ok(!text.includes(bad), bad);
  const j = JSON.parse(text);
  assert.equal(j.sessions.length, 2);
  assert.deepEqual(j.sessions[0], { id: '3D4e5F6g7H8'.slice(-10), t: 1796700000, paidAt: 1796700300, status: 'complete', paid: true, amount: 4900, cur: 'usd', refunded: 0, settled: { amount: 17995, fee: 842, net: 17153, cur: 'aed' }, discount: 0, src: 'email_bk1_adults', lang: 'en', place: 'hero', price: 'xmas', bot: false, tap: false, country: 'CA' });
  assert.equal(j.sessions[1].paid, false);
  assert.equal(j.sessions[1].bot, true);
  assert.equal(j.sessions[1].refunded, null);
  assert.equal(j.next, 'cs_live_open00000002');
  assert.deepEqual(j.hits, { '2026-12-09': { '12|en|ig_bio': 1 } });
  assert.ok(asked[0].includes(`created%5Bgte%5D=${LAUNCH / 1000}`) && asked[0].includes('limit=100') && asked[0].includes('balance_transaction'), asked[0]);

  // the next page: the cursor goes to Stripe, the page counts are not sent twice
  const r2 = await (await h(new Request(`${SITE}/api/breakaway-sales?after=cs_live_open00000002`, { headers: { authorization: 'Bearer k' } }))).json();
  assert.ok(asked[1].includes('starting_after=cs_live_open00000002'));
  assert.equal(r2.hits, undefined);
  assert.equal((await h(new Request(`${SITE}/api/breakaway-sales?after=../../x`, { headers: { authorization: 'Bearer k' } }))).status, 400);
});

test('if Stripe refuses the deep read, the feed asks for less instead of failing', async () => {
  const asked = [];
  const stripeImpl = async (key, method, path) => { asked.push(path); if (path.includes('balance_transaction')) throw new Error('too deep'); return { has_more: false, data: [session({ payment_intent: { latest_charge: { created: 5, amount_refunded: 4900 } } })] }; };
  const h = sales({ stripeImpl, env: {}, hits: blobs, keySha: await sha('k') });
  const j = await (await h(new Request(`${SITE}/api/breakaway-sales`, { headers: { authorization: 'Bearer k' } }))).json();
  assert.equal(asked.length, 2);
  assert.equal(j.depth, 'data.payment_intent.latest_charge');
  assert.equal(j.sessions[0].refunded, 4900);
  assert.equal(j.sessions[0].settled, null);
  assert.equal(j.next, null);
  const down = sales({ stripeImpl: async () => { throw new Error('Invalid API Key'); }, env: {}, hits: blobs, keySha: await sha('k') });
  assert.equal((await down(new Request(`${SITE}/api/breakaway-sales`, { headers: { authorization: 'Bearer k' } }))).status, 502);
});

test('a refunded sale is told apart from a kept one', () => {
  assert.equal(row(session()).refunded, 0);
  assert.equal(row(session({ payment_intent: { latest_charge: { created: 1, amount_refunded: 4900 } } })).refunded, 4900);
  assert.equal(row(session({ payment_intent: 'pi_only_an_id' })).refunded, null);
});

test('the payment page remembers the button and marks crawlers, and coming back is not a new visit', async () => {
  const sent = [];
  const stripeImpl = async (key, method, path, params) => { sent.push(params); return { url: 'https://checkout.stripe.com/c/pay/x' }; };
  const h = checkout({ stripeImpl, env: { STRIPE_SECRET_KEY: 'sk' } });
  await h(new Request(`${SITE}/api/breakaway-checkout?lang=de&src=email_bk1_teens&place=Price<b>`, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone)' } }));
  assert.equal(sent[0]['metadata[place]'], 'priceb');
  assert.equal(sent[0]['metadata[bot]'], undefined);
  assert.equal(sent[0].cancel_url, `${SITE}/de/breakaway?src=email_bk1_teens&back=1`);
  await h(new Request(`${SITE}/api/breakaway-checkout?lang=en&src=site`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } }));
  assert.equal(sent[1]['metadata[bot]'], '1');
  assert.equal(sent[1]['metadata[place]'], undefined);
  // a press made by hand carries tap=1; a followed link does not
  assert.equal(sent[0]['metadata[tap]'], undefined);
  await h(new Request(`${SITE}/api/breakaway-checkout?lang=en&src=ig_bio&place=hero&tap=1`, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone)' } }));
  assert.equal(sent[2]['metadata[tap]'], '1');
  assert.equal(row(session({ metadata: { kind: 'breakaway', tap: '1' } })).tap, true);
});

test('robots are told to stay off the functions', () => {
  assert.match(fs.readFileSync('robots.txt', 'utf8'), /^Disallow: \/api\/\s*$/m);
});

test('all six sales pages count the open and send the button name, and the privacy pages say so', () => {
  for (const l of LANGS) {
    const page = fs.readFileSync(l === 'en' ? 'breakaway.html' : `${l}/breakaway.html`, 'utf8');
    assert.ok(page.includes("sendBeacon('/api/breakaway-hit'"), `${l}: counter on the page (rebuild the page)`);
    assert.ok(page.includes("'&place='"), `${l}: button name in the pay link`);
    assert.ok(page.includes("a.href += '&tap=1'"), `${l}: a press by hand marks itself (rebuild the page)`);
    assert.ok(!/<a (?![^>]*rel="nofollow")[^>]*breakaway-checkout/.test(page), `${l}: every pay link says nofollow`);
    const home = fs.readFileSync(l === 'en' ? 'index.html' : `${l}/index.html`, 'utf8');
    assert.ok(home.includes("a.href+='&tap=1'") && !/<a (?![^>]*rel="nofollow")[^>]*breakaway-checkout/.test(home), `${l}: homepage buy button marks a press by hand and says nofollow (run --band)`);
    const privacy = fs.readFileSync(l === 'en' ? 'privacy.html' : `${l}/privacy.html`, 'utf8');
    assert.ok(privacy.includes('id="page-count"') && privacy.includes('BREAKAWAY'), `${l}: privacy page names the page counter`);
  }
});
