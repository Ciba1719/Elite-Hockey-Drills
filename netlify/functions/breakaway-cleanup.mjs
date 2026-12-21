// TEMPORARY (2026-12-21): BREAKAWAY was taken off the site. This removes what it left behind,
// then this file is deleted in the next commit.
//   POST /api/breakaway-cleanup         (header: Authorization: Bearer <key>)   do it
//   POST /api/breakaway-cleanup?dry=1   count only
// 1. Stripe: every BREAKAWAY payment page that is still open is expired, so nobody can pay.
// 2. Netlify Blobs: the stores breakaway-test, breakaway-hits, breakaway-codes, breakaway-state,
//    breakaway-coach are emptied, and buyer records ending in ":breakaway" are deleted.
// Returns counts only. Only the SHA-256 of the key is here (public repo).
import { getStore } from '@netlify/blobs';
import { stripe, timingSafeEqual } from '../lib/paywall.mjs';

export const config = { path: '/api/breakaway-cleanup' };
const KEY_SHA256 = '6d8ad315d7e5bbbe19e39779e37e98e084cb92d1162add10e050a8e263a8c708';
const LAUNCH = Math.floor(Date.parse('2026-12-07T00:00:00Z') / 1000);
const STORES = ['breakaway-test', 'breakaway-hits', 'breakaway-codes', 'breakaway-state', 'breakaway-coach'];

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const auth = req.headers.get('authorization') || '';
  const key = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!key || !timingSafeEqual(await sha256hex(key), KEY_SHA256)) return json({ error: 'no access' }, 401);
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const out = { ok: true, dry, stripe: { open: 0, expired: 0, errors: [] }, blobs: {} };

  // 1. Stripe payment pages still open
  try {
    let after = '';
    for (let i = 0; i < 20; i++) {
      const q = new URLSearchParams({ limit: '100', status: 'open', 'created[gte]': String(LAUNCH) });
      if (after) q.set('starting_after', after);
      const list = await stripe(process.env.STRIPE_SECRET_KEY, 'GET', `checkout/sessions?${q}`);
      for (const s of list.data || []) {
        if (s.metadata?.kind !== 'breakaway') continue;
        out.stripe.open++;
        if (dry) continue;
        try { await stripe(process.env.STRIPE_SECRET_KEY, 'POST', `checkout/sessions/${s.id}/expire`); out.stripe.expired++; } catch (e) { out.stripe.errors.push(String(e.message).slice(0, 120)); }
      }
      if (!list.has_more || !list.data?.length) break;
      after = list.data[list.data.length - 1].id;
    }
  } catch (e) { out.stripe.errors.push(String(e.message).slice(0, 200)); }

  // 2. Stored records
  for (const name of STORES) {
    try {
      const store = getStore({ name, consistency: 'strong' });
      const { blobs } = await store.list();
      out.blobs[name] = blobs.length;
      if (!dry) for (const b of blobs) await store.delete(b.key);
    } catch (e) { out.blobs[name] = 'error: ' + String(e.message).slice(0, 120); }
  }
  try {
    const buyers = getStore('buyers');
    const { blobs } = await buyers.list({ prefix: 'buyer:' });
    const mine = blobs.map((b) => b.key).filter((k) => k.endsWith(':breakaway'));
    out.blobs.buyers_breakaway = mine.length;
    if (!dry) for (const k of mine) await buyers.delete(k);
  } catch (e) { out.blobs.buyers_breakaway = 'error: ' + String(e.message).slice(0, 120); }
  return json(out);
};
