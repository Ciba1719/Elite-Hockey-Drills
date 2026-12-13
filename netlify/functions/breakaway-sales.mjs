// GET /api/breakaway-sales   (header: Authorization: Bearer <key>)
// The numbers behind the owner's morning summary of BREAKAWAY sales:
//   sessions: every time the buy button was pressed (a Stripe payment page was opened), with
//             the link tag, page language, button, whether it was paid, the amount, refunds.
//             No names and no email addresses leave this function.
//   hits:     how many times the sales page was opened, per day, hour, language and link tag
//             (counted by /api/breakaway-hit).
//   tests:    how many people asked for the free Day 1 test by email, counted the same way
//             (by /api/breakaway-test). Counts only: no addresses.
// One call returns up to 100 sessions, newest first; `next` is passed back as ?after= for more.
// The repo is public, so only the SHA-256 of the key is here; the key itself is in
// _breakaway/sales-key.txt on the owner's computer.
import { getStore } from '@netlify/blobs';
import { stripe, timingSafeEqual } from '../lib/paywall.mjs';

export const config = { path: '/api/breakaway-sales' };
export const LAUNCH = Date.parse('2026-12-07T00:00:00Z');
export const KEY_SHA256 = '6d8ad315d7e5bbbe19e39779e37e98e084cb92d1162add10e050a8e263a8c708';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const obj = (x) => (x && typeof x === 'object' ? x : null);

// What the summary needs from one Stripe payment page, and nothing personal.
export function row(s) {
  const ch = obj(obj(s.payment_intent)?.latest_charge);
  const bt = obj(ch?.balance_transaction);
  return {
    id: String(s.id || '').slice(-10),
    t: s.created || 0, // the buy button was pressed (seconds)
    paidAt: ch?.created || null,
    status: s.status || '', // open | complete | expired
    paid: s.payment_status === 'paid',
    amount: s.amount_total || 0,
    cur: s.currency || '',
    refunded: ch ? ch.amount_refunded || 0 : null, // null = not known
    settled: bt ? { amount: bt.amount, fee: bt.fee, net: bt.net, cur: bt.currency } : null,
    discount: s.total_details?.amount_discount || 0,
    src: s.metadata?.src || '',
    lang: s.metadata?.lang || '',
    place: s.metadata?.place || '',
    price: s.metadata?.price || '',
    bot: s.metadata?.bot === '1',
    tap: s.metadata?.tap === '1', // the buy button was pressed by hand on our page
    country: s.customer_details?.address?.country || '',
  };
}

// The refund and the money that really arrived sit three levels under the session. If Stripe
// refuses that depth, ask for less rather than fail.
const EXPANDS = ['data.payment_intent.latest_charge.balance_transaction', 'data.payment_intent.latest_charge', ''];
async function page(stripeImpl, key, after) {
  let last;
  for (const ex of EXPANDS) {
    const q = new URLSearchParams({ limit: '100', 'created[gte]': String(Math.floor(LAUNCH / 1000)) });
    if (after) q.set('starting_after', after);
    if (ex) q.append('expand[]', ex);
    try { return { ...(await stripeImpl(key, 'GET', `checkout/sessions?${q}`)), depth: ex }; } catch (e) { last = e; }
  }
  throw last;
}

async function readHits(store) {
  const { blobs } = await store.list({ prefix: 'd:' });
  const keys = blobs.map((b) => b.key).sort().slice(-90);
  const days = await Promise.all(keys.map((k) => store.get(k, { type: 'json' }).catch(() => null)));
  return Object.fromEntries(keys.map((k, i) => [k.slice(2), days[i] || {}]));
}

export function makeHandler({ stripeImpl = stripe, env = process.env, hits = () => getStore({ name: 'breakaway-hits', consistency: 'strong' }), tests = () => getStore({ name: 'breakaway-test', consistency: 'strong' }), keySha = KEY_SHA256, now = () => Date.now() } = {}) {
  return async (req) => {
    if (req.method !== 'GET') return json({ error: 'GET only' }, 405);
    const auth = req.headers.get('authorization') || '';
    const key = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!key || !timingSafeEqual(await sha256hex(key), keySha)) return json({ error: 'no access' }, 401);

    const after = new URL(req.url).searchParams.get('after') || '';
    if (after && !/^cs_[A-Za-z0-9_]+$/.test(after)) return json({ error: 'bad cursor' }, 400);
    let list;
    try { list = await page(stripeImpl, env.STRIPE_SECRET_KEY, after); } catch (e) {
      console.error('[breakaway-sales]', e?.message || e);
      return json({ error: 'stripe', why: String(e?.message || e).slice(0, 200) }, 502);
    }
    const data = list.data || [];
    const out = {
      ok: true,
      now: new Date(now()).toISOString(),
      launch: new Date(LAUNCH).toISOString(),
      depth: list.depth,
      sessions: data.filter((s) => s.metadata?.kind === 'breakaway').map(row),
      next: list.has_more && data.length ? data[data.length - 1].id : null,
    };
    if (!after) {
      try { out.hits = await readHits(hits()); } catch (e) { console.error('[breakaway-sales] hits', e.message); out.hits = null; }
      try { out.tests = await readHits(tests()); } catch (e) { console.error('[breakaway-sales] tests', e.message); out.tests = null; }
    }
    return json(out);
  };
}

export default makeHandler();
