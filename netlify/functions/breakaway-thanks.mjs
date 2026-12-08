// GET /breakaway/thanks?session_id=... -> after paying for BREAKAWAY.
// Checks the payment with Stripe, records the buyer (+ gift code), sets the access cookie on
// this 200 response, and shows: open the program, the gift code and the printable card.
// GA gets one "purchase" event per payment (the page remembers it was sent).
import { getStore } from '@netlify/blobs';
import { stripe, makeToken, cookie, COOKIE_NAME } from '../lib/paywall.mjs';
import { T, pickLang, esc, fill, shell, recordBreakaway, programLink, CONTACT } from '../lib/breakaway.mjs';

export const config = { path: '/breakaway/thanks' };
const YEAR = 60 * 60 * 24 * 365;

export function makeHandler({ stripeImpl = stripe, env = process.env, stores = () => ({ buyers: getStore('buyers'), codes: getStore({ name: 'breakaway-codes', consistency: 'strong' }) }) } = {}) {
  return async (req) => {
    const url = new URL(req.url);
    const sid = url.searchParams.get('session_id') || '';
    let s = null;
    if (/^cs_[A-Za-z0-9_]+$/.test(sid)) {
      try { s = await stripeImpl(env.STRIPE_SECRET_KEY, 'GET', `checkout/sessions/${sid}`); } catch (e) { console.error('[breakaway-thanks]', e.message); }
    }
    const lang = pickLang(s?.metadata?.lang || url.searchParams.get('lang'));
    const t = T[lang];
    const email = (s?.customer_details?.email || '').trim().toLowerCase();
    if (!s || s.payment_status !== 'paid' || s.metadata?.kind !== 'breakaway' || !email) {
      const body = `<div class="logo">BREAK<span>AWAY</span></div><p style="margin-top:18px">${esc(t.thNotPaid)}</p><a class="btn alt" href="/restore">${esc(t.lockRestore)}</a>`;
      return new Response(shell({ lang, title: t.thTitle, body }), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
    }
    const { buyers, codes } = stores();
    const rec = await recordBreakaway({ buyers, codes, email, sid, lang, secret: env.COOKIE_SECRET });
    const longToken = await makeToken(env.COOKIE_SECRET, email, YEAR * 10);
    const shortToken = await makeToken(env.COOKIE_SECRET, email, YEAR);
    // The button also carries the payment's id: if the record we just saved cannot be read for a
    // moment, the program page checks the payment with Stripe itself, so a buyer is never locked out.
    const open = `${programLink(url.origin, lang, longToken).replace(url.origin, '')}&session_id=${encodeURIComponent(sid)}`;
    const value = (s.amount_total || 0) / 100;
    const cur = String(s.currency || 'usd').toUpperCase();
    const ev = `try{var k='bk_purchase_${sid.slice(-12)}';if(!localStorage.getItem(k)){gtag('event','purchase',{transaction_id:${JSON.stringify(sid)},value:${value},currency:'${cur}',items:[{item_id:'breakaway',item_name:'BREAKAWAY',price:${value},quantity:1}],src:${JSON.stringify(String(s.metadata?.src || ''))}});localStorage.setItem(k,'1');}}catch(e){}`;
    const body = `<div class="logo">BREAK<span>AWAY</span></div>
<div class="k">${esc(t.thKicker)}</div>
<h1>${esc(t.thH)}</h1>
<p>${esc(t.thLead)}</p>
<a class="btn" href="${esc(open)}">${esc(t.thOpen)} &rarr;</a>
<p class="s">${esc(fill(t.thTied, { email }))} ${esc(t.thEmailed)}</p>
<p class="s">${esc(t.thWeekly)}</p>
<div class="gift"><h2>&#127873; ${esc(t.thGiftH)}</h2><p class="s">${esc(t.thGiftP)}</p>
<div class="k" style="text-align:center">${esc(t.thCodeLabel)}</div><div class="code">${esc(rec.code)}</div>
<a class="btn alt" href="/breakaway/card?c=${esc(rec.code)}&amp;l=${lang}" target="_blank" rel="noopener">${esc(t.thPrint)}</a></div>
<p class="s"><a href="mailto:${CONTACT}">${CONTACT}</a></p>`;
    return new Response(shell({ lang, title: t.thTitle, body, gtagEvent: ev }), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Set-Cookie': cookie(COOKIE_NAME, shortToken, YEAR) },
    });
  };
}

export default makeHandler();
