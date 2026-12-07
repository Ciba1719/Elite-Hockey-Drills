// GET /api/breakaway-state -> the saved progress of whoever has BREAKAWAY access here
//                             (the buyer's access cookie, or a gift-code cookie).
// PUT /api/breakaway-state -> saves it.
// So a player's level, first day, done sessions and test numbers follow their access to any
// phone or computer, and survive a cleared browser. Training numbers only. The page merges
// what it has with what is stored (each value carries the time it was last changed), then sends
// the result; this function only checks the shape and keeps it. The weekly emails
// (breakaway-coach.mjs) read the same record: first day, done sessions, time zone.
import { getStore } from '@netlify/blobs';
import { verifyToken, parseCookies, COOKIE_NAME } from '../lib/paywall.mjs';
import { ownsBreakaway, codeIsGood, stateKey, OWNER_CODE_SHA256 } from '../lib/breakaway.mjs';

export const config = { path: '/api/breakaway-state' };
const GIFT_COOKIE = 'bk_gift';
const MAX = 12000;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });

const SES = /^w[1-6]s[0-9]$/;
const TID = /^[a-z]{2,12}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^(level|start|d:w[1-6]s[0-9]|t:[a-z]{2,12}\.[ab])$/;
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

// Keeps only what the program page stores; anything else is dropped.
export function clean(x, now = Date.now()) {
  const o = { level: null, start: '', done: {}, doneAt: {}, tests: {}, ts: {} };
  if (!isObj(x)) return o;
  if ([1, 2, 3].includes(x.level)) o.level = x.level;
  if (typeof x.start === 'string' && DAY.test(x.start)) o.start = x.start;
  // minutes east of UTC on the device that saved last: the weekly emails use it to arrive in the morning
  if (Number.isInteger(x.tz) && x.tz >= -720 && x.tz <= 840) o.tz = x.tz;
  if (isObj(x.done)) for (const [k, v] of Object.entries(x.done)) if (SES.test(k)) o.done[k] = !!v;
  if (isObj(x.doneAt)) for (const [k, v] of Object.entries(x.doneAt)) if (SES.test(k) && typeof v === 'string' && DAY.test(v)) o.doneAt[k] = v;
  if (isObj(x.tests)) for (const [k, v] of Object.entries(x.tests)) {
    if (!TID.test(k) || !isObj(v)) continue;
    const t = {};
    for (const d of ['a', 'b']) if (v[d] != null && String(v[d]) !== '') t[d] = String(v[d]).slice(0, 12);
    o.tests[k] = t;
  }
  if (isObj(x.ts)) for (const [k, v] of Object.entries(x.ts)) if (STAMP.test(k) && Number.isFinite(v) && v > 0 && v < now + 864e5) o.ts[k] = Math.round(v);
  return o;
}

export function makeHandler({
  env = process.env,
  stores = () => ({
    buyers: getStore('buyers'),
    codes: getStore({ name: 'breakaway-codes', consistency: 'strong' }),
    state: getStore({ name: 'breakaway-state', consistency: 'strong' }),
  }),
  ownerSha = OWNER_CODE_SHA256,
} = {}) {
  return async (req) => {
    if (req.method !== 'GET' && req.method !== 'PUT') return json({ error: 'GET or PUT only' }, 405);
    const ck = parseCookies(req);
    const { buyers, codes, state } = stores();

    // who is this: the same two ways the program page opens
    let who = null;
    const buyer = await verifyToken(env.COOKIE_SECRET, ck[COOKIE_NAME]);
    if (buyer && (await ownsBreakaway(buyers, buyer.email))) who = String(buyer.email).toLowerCase();
    if (!who) {
      const g = await verifyToken(env.COOKIE_SECRET, ck[GIFT_COOKIE]);
      if (g && String(g.email).startsWith('code:') && (await codeIsGood(codes, String(g.email).slice(5), ownerSha))) who = String(g.email);
    }
    if (!who) return json({ error: 'no access' }, 401);
    const key = await stateKey(who);

    if (req.method === 'GET') {
      let saved = null;
      try { saved = await state.get(key, { type: 'json' }); } catch (e) { console.error('[breakaway-state] get', e.message); return json({ error: 'try again' }, 503); }
      return json({ state: saved ? clean(saved) : null });
    }

    if (!/^application\/json/i.test(req.headers.get('content-type') || '')) return json({ error: 'json only' }, 415);
    const text = await req.text();
    if (!text || text.length > MAX) return json({ error: 'empty or too large' }, 413);
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: 'bad json' }, 400); }
    const next = clean(body);
    try { await state.setJSON(key, next); } catch (e) { console.error('[breakaway-state] set', e.message); return json({ error: 'try again' }, 503); }
    return json({ ok: true });
  };
}

export default makeHandler();
