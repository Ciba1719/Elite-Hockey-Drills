// POST /api/gift-redeem  { code, email, lang }  -> the player uses a gift code (/redeem page).
// The owner gets an email "switch on one year for <email>", the code is marked as used, and
// the player gets a short confirmation. Details: netlify/lib/gift.mjs and HockeyAPP/docs/GIFT.md.
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import { pickLang } from '../lib/gift-texts.mjs';
import { redeemGift, normCode, isEmail, clean } from '../lib/gift.mjs';

export const config = { path: '/api/gift-redeem' };
export const PER_IP_PER_HOUR = 10;

const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 32);
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export function makeHandler({
  store = () => getStore({ name: 'gifts', consistency: 'strong' }),
  env = process.env,
  fetchImpl = (...a) => fetch(...a),
  now = () => Date.now(),
} = {}) {
  return async (req, context) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
    if (!body || typeof body !== 'object') return json({ error: 'bad_request' }, 400);
    if (clean(body.website)) return json({ ok: true }); // hidden field no person fills in

    const code = normCode(body.code);
    if (!code) return json({ error: 'invalid_code' }, 400);
    const email = String(body.email || '').trim().toLowerCase();
    if (!isEmail(email)) return json({ error: 'invalid_email' }, 400);
    const lang = pickLang(body.lang);

    let s;
    try {
      s = store();
      // Guessing codes is stopped here: a handful of tries an hour per connection.
      const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
      const hourKey = `ip-${sha(ip)}-${Math.floor(now() / 3600000)}`;
      const count = Number(await s.get(hourKey)) || 0;
      if (count >= PER_IP_PER_HOUR) return json({ error: 'rate_limited' }, 429);
      await s.set(hourKey, String(count + 1));
      const out = await redeemGift({ code, email, lang, store: s, env, fetchImpl, now });
      if (out.error) return json({ error: out.error }, out.status);
      console.log(`[gift-redeem] ${code} used (${lang})${out.again ? ' again' : ''}`);
      return json({ ok: true });
    } catch (e) {
      console.error(`[gift-redeem] ${e?.message || e}`);
      return json({ error: 'not_delivered' }, 502);
    }
  };
}

export default makeHandler();
