// GET  /breakaway/emails?t=..&l=..  -> "Stop the weekly emails?" with a button. Opening the link
//                                      stops nothing, so a mail scanner that follows links cannot
//                                      unsubscribe anybody.
// POST /breakaway/emails?t=..&l=..  -> stops them (this is also what a mail app's own
//                                      "unsubscribe" button calls). With on=1: turns them back on.
// GET  /api/breakaway-coach         -> is the hourly sender alive: the time of its last run.
//                                      No names, no addresses, no counts.
// The link's token is for "stop:<email>": it stops emails and opens nothing else.
import { getStore } from '@netlify/blobs';
import { verifyToken } from '../lib/paywall.mjs';
import { pickLang, esc, shell } from '../lib/breakaway.mjs';
import { C, STOP_PREFIX } from '../lib/breakaway-coach.mjs';

export const config = { path: ['/breakaway/emails', '/api/breakaway-coach'] };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export function makeHandler({ env = process.env, store = () => getStore({ name: 'breakaway-coach', consistency: 'strong' }), clock = () => Date.now() } = {}) {
  return async (req) => {
    const url = new URL(req.url);
    const coach = store();

    if (url.pathname === '/api/breakaway-coach') {
      let beat = null;
      try { beat = await coach.get('beat', { type: 'json' }); } catch (e) { console.error('[breakaway-emails] beat', e.message); }
      if (!beat) return json({ ok: false, last_run: null, note: 'no run recorded yet' });
      const mins = Math.round((clock() - Date.parse(beat.t)) / 60000);
      // alive = it ran within the last two hours and that run had no error
      return json({ ok: !!beat.ok && mins <= 120, last_run: beat.t, minutes_ago: mins, errors: beat.errors || 0, note: beat.note || '' });
    }

    if (req.method !== 'GET' && req.method !== 'POST') return new Response('GET or POST only', { status: 405 });
    const lang = pickLang(url.searchParams.get('l'));
    const x = C[lang];
    const page = (inner, status = 200) => new Response(
      shell({ lang, title: x.stopTitle, track: false, body: `<div class="logo">BREAK<span>AWAY</span></div>${inner}` }),
      { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } },
    );
    const h1 = (s) => `<h1 style="font-size:34px;line-height:1.05;margin-top:20px">${esc(s)}</h1>`;
    const button = (label, on) => `<form method="post"><input type="hidden" name="on" value="${on ? 1 : 0}"><button class="btn${on ? ' alt' : ''}" type="submit">${esc(label)}</button></form>`;
    const offPage = () => page(`${h1(x.offH)}<p>${esc(x.offP)}</p>${button(x.onBtn, true)}`);

    const who = await verifyToken(env.COOKIE_SECRET, url.searchParams.get('t') || '');
    if (!who || !String(who.email).startsWith(STOP_PREFIX)) return page(`<p style="margin-top:20px">${esc(x.bad)}</p>`, 400);
    const key = `off:${String(who.email).slice(STOP_PREFIX.length)}`;

    try {
      if (req.method === 'GET') {
        if (await coach.get(key)) return offPage();
        return page(`${h1(x.stopH)}<p>${esc(x.stopP)}</p>${button(x.stopBtn, false)}`);
      }
      const body = new URLSearchParams(await req.text().catch(() => ''));
      if (body.get('on') === '1') {
        await coach.delete(key);
        return page(`${h1(x.onH)}<p>${esc(x.onP)}</p>`);
      }
      await coach.setJSON(key, { t: clock() });
      return offPage();
    } catch (e) {
      console.error('[breakaway-emails]', e.message);
      return page(`<p style="margin-top:20px">${esc(x.bad)}</p>`, 503);
    }
  };
}

export default makeHandler();
