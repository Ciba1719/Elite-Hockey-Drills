// The free Day 1 test by email (see netlify/lib/breakaway-test.mjs).
// POST /api/breakaway-test  { email, lang, src, tz }
//        -> emails the four tests of Day 1 to that address, once a day at most, and remembers
//           the address so the hourly sender (breakaway-test-remind.mjs) can send at most two
//           reminders. The address is NOT added to the newsletter.
// GET  /api/breakaway-test  -> is the hourly reminder sender alive: the time of its last run.
//                              No names, no addresses, no counts.
// GET  /breakaway/test-emails?t=..&l=..  -> "Stop the reminders?" with a button. Opening the link
//                                           stops nothing, so a mail scanner cannot unsubscribe anybody.
// POST /breakaway/test-emails?t=..&l=..  -> stops them (also what a mail app's own "unsubscribe"
//                                           button calls). With on=1: turns them back on.
// Storage: Netlify Blobs store "breakaway-test":
//   lead:<email> -> { t, lang, src, tz, sent: { t1, r1, r2 } }      off:<email> -> { t }
//   d:<day>      -> how many people asked, per hour, language and link tag (no addresses)
// Switch it off without a deploy: set BREAKAWAY_TEST_OFF=1 on Netlify.
import { getStore } from '@netlify/blobs';
import { verifyToken } from '../lib/paywall.mjs';
import { pickLang, cleanSrc, esc, shell } from '../lib/breakaway.mjs';
import { sendCoachEmail } from '../lib/breakaway-coach.mjs';
import { X, STOP_PREFIX, STOP_PATH, DAY_CAP, RESEND_GAP, cleanEmail, testMail, stopLinkFor } from '../lib/breakaway-test.mjs';
import { addHit, dayKey } from './breakaway-hit.mjs';

export const config = { path: ['/api/breakaway-test', '/breakaway/test-emails'] };
const SITE = 'https://elitehockeydrills.com';
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor|curl|wget|python|facebookexternalhit|whatsapp|telegram/i;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
async function short(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeHandler({ env = process.env, store = () => getStore({ name: 'breakaway-test', consistency: 'strong' }), fetchImpl = fetch, clock = () => Date.now() } = {}) {
  // ----- the stop page -----
  async function stopPage(req, url) {
    if (req.method !== 'GET' && req.method !== 'POST') return new Response('GET or POST only', { status: 405 });
    const lang = pickLang(url.searchParams.get('l'));
    const x = X[lang];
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
    const s = store();
    try {
      if (req.method === 'GET') {
        if (await s.get(key)) return offPage();
        return page(`${h1(x.stopH)}<p>${esc(x.stopP)}</p>${button(x.stopBtn, false)}`);
      }
      const body = new URLSearchParams(await req.text().catch(() => ''));
      if (body.get('on') === '1') {
        await s.delete(key);
        return page(h1(x.onH));
      }
      await s.setJSON(key, { t: clock() });
      return offPage();
    } catch (e) {
      console.error('[breakaway-test] stop', e.message);
      return page(`<p style="margin-top:20px">${esc(x.bad)}</p>`, 503);
    }
  }

  return async (req) => {
    const url = new URL(req.url);
    if (url.pathname === STOP_PATH) return stopPage(req, url);

    if (req.method === 'GET') {
      let beat = null;
      try { beat = await store().get('beat', { type: 'json' }); } catch (e) { console.error('[breakaway-test] beat', e.message); }
      if (!beat) return json({ ok: false, last_run: null, note: 'no run recorded yet' });
      const mins = Math.round((clock() - Date.parse(beat.t)) / 60000);
      return json({ ok: !!beat.ok && mins <= 120, last_run: beat.t, minutes_ago: mins, errors: beat.errors || 0, note: beat.note || '' });
    }
    if (req.method !== 'POST') return json({ ok: false, why: 'post' }, 405);
    if (env.BREAKAWAY_TEST_OFF === '1') return json({ ok: false, why: 'off' }, 503);
    if (!env.RESEND_API_KEY || !env.COOKIE_SECRET) return json({ ok: false, why: 'setup' }, 503);
    // Only our own pages: the request has to come from a page of this site.
    let from = '';
    try { from = new URL(req.headers.get('origin') || req.headers.get('referer') || '').host; } catch { /* no sender */ }
    if (!from || from !== url.host) return json({ ok: false, why: 'origin' }, 403);

    let body;
    try {
      const text = await req.text();
      if (!text || text.length > 600) return json({ ok: false, why: 'email' }, 400);
      body = JSON.parse(text);
    } catch { return json({ ok: false, why: 'email' }, 400); }
    // A robot that fills every field, or says it is one: thanked and ignored.
    if (body?.hp || BOT.test(req.headers.get('user-agent') || '')) return json({ ok: true });
    const email = cleanEmail(body?.email);
    if (!email) return json({ ok: false, why: 'email' }, 400);
    const lang = pickLang(body?.lang);
    const src = cleanSrc(body?.src);
    const tz = Number.isInteger(body?.tz) && body.tz >= -720 && body.tz <= 840 ? body.tz : null;
    const now = clock();
    const s = store();
    const key = `lead:${email}`;

    let lead = null;
    try {
      lead = await s.get(key, { type: 'json' });
      if (lead?.sent?.t1 && now - lead.sent.t1 < RESEND_GAP) return json({ ok: true }); // already sent today
      if (!lead) {
        const day = (await s.get(dayKey(now), { type: 'json' })) || {};
        if (Object.values(day).reduce((a, b) => a + (Number(b) || 0), 0) >= DAY_CAP) return json({ ok: false, why: 'busy' }, 429);
      }
    } catch (e) {
      console.error('[breakaway-test] read', e.message);
      return json({ ok: false, why: 'store' }, 503);
    }

    const origin = env.SITE_URL || SITE;
    const stopLink = await stopLinkFor(env.COOKIE_SECRET, origin, lang, email);
    const mail = testMail({ lang, origin, stopLink, now });
    try {
      await sendCoachEmail({ to: email, mail, stopLink, key: `bk-test/${await short(email)}/t1/${lang}/${Math.floor(now / 864e5)}`, fetchImpl, apiKey: env.RESEND_API_KEY });
    } catch (e) {
      console.error('[breakaway-test] send', e.message);
      return json({ ok: false, why: 'send' }, 502);
    }
    const isNew = !lead;
    const rec = lead || { t: now, lang, src, tz, sent: {} };
    rec.lang = lang;
    if (tz != null) rec.tz = tz;
    rec.sent = { ...(rec.sent || {}), t1: now };
    try {
      await s.setJSON(key, rec);
      if (isNew) await addHit(s, { lang, src, now });
    } catch (e) { console.error('[breakaway-test] save', e.message); } // the test went out; only the reminders are lost
    return json({ ok: true });
  };
}

export default makeHandler();
