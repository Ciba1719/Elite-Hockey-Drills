// POST /api/seal -> encrypts the posted text with the site's key and returns it (base64).
// Used once per update by _breakaway/seal.mjs so the paid BREAKAWAY pages can live in the
// public repo in encrypted form. It only encrypts: nothing can be read back through it.
// GET /api/seal -> for each language: does the stored copy open with the live key, and its size.
// Shows no content, only { en: { ok: true, chars: 75444 }, ... }.
import { seal, unseal, LANGS } from '../lib/breakaway.mjs';
import SEALED from '../private/breakaway-sealed.mjs';

export const config = { path: '/api/seal' };
const MAX = 3 * 1024 * 1024;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export function makeHandler({ env = process.env, sealed = SEALED } = {}) {
  return async (req) => {
    if (req.method === 'GET') {
      const out = {};
      for (const l of LANGS) {
        if (!sealed[l]) { out[l] = { ok: false, why: 'missing' }; continue; }
        try { out[l] = { ok: true, chars: (await unseal(env.COOKIE_SECRET, sealed[l])).length }; } catch { out[l] = { ok: false, why: 'does not open' }; }
      }
      return json(out);
    }
    if (req.method !== 'POST') return new Response('GET or POST only', { status: 405 });
    const text = await req.text();
    if (!text || text.length > MAX) return new Response('empty or too large', { status: 413 });
    try {
      return new Response(await seal(env.COOKIE_SECRET, text), { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
    } catch (e) {
      console.error('[seal]', e.message);
      return new Response('seal failed', { status: 500 });
    }
  };
}

export default makeHandler();
