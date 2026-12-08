// GET /breakaway/program?lang=..&t=.. -> the paid BREAKAWAY program page.
// Opens for: the buyer's access cookie, the forever link from the email (?t=), a paid Stripe
// session (?session_id=), or a gift-code cookie (bk_gift, set by /redeem-breakaway).
// The page itself is stored encrypted in netlify/private/breakaway-sealed.mjs (public repo).
import { getStore } from '@netlify/blobs';
import { stripe, makeToken, verifyToken, parseCookies, cookie, COOKIE_NAME } from '../lib/paywall.mjs';
import { T, LANGS, pickLang, langFromHeader, esc, shell, unseal, ownsBreakaway, recordBreakaway, salesPath, codeIsGood, OWNER_CODE_SHA256 } from '../lib/breakaway.mjs';
import SEALED from '../private/breakaway-sealed.mjs';

export const config = { path: '/breakaway/program' };
const YEAR = 60 * 60 * 24 * 365;
export const GIFT_COOKIE = 'bk_gift';
const cache = new Map();

export function makeHandler({
  env = process.env,
  sealed = SEALED,
  stripeImpl = stripe,
  stores = () => ({ buyers: getStore('buyers'), codes: getStore({ name: 'breakaway-codes', consistency: 'strong' }) }),
  ownerSha = OWNER_CODE_SHA256,
} = {}) {
  async function page(lang) {
    const l = sealed[lang] ? lang : 'en';
    if (!cache.has(l)) {
      if (!sealed[l]) return null;
      cache.set(l, await unseal(env.COOKIE_SECRET, sealed[l]));
    }
    return cache.get(l);
  }
  return async (req) => {
    const url = new URL(req.url);
    const ck = parseCookies(req);
    const qLang = url.searchParams.get('lang');
    const lang = qLang && LANGS.includes(qLang) ? qLang : pickLang(ck.bk_lang || langFromHeader(req));
    const { buyers, codes } = stores();
    let email = null;
    let ok = false;

    const fromCookie = await verifyToken(env.COOKIE_SECRET, ck[COOKIE_NAME]);
    if (fromCookie && (await ownsBreakaway(buyers, fromCookie.email))) { email = fromCookie.email; ok = true; }

    if (!ok && url.searchParams.get('t')) {
      const v = await verifyToken(env.COOKIE_SECRET, url.searchParams.get('t'));
      if (v && (await ownsBreakaway(buyers, v.email))) { email = v.email; ok = true; }
    }

    const sid = url.searchParams.get('session_id') || '';
    if (!ok && /^cs_[A-Za-z0-9_]+$/.test(sid)) {
      try {
        const s = await stripeImpl(env.STRIPE_SECRET_KEY, 'GET', `checkout/sessions/${sid}`);
        const e = (s.customer_details?.email || '').trim().toLowerCase();
        if (s.payment_status === 'paid' && s.metadata?.kind === 'breakaway' && e) {
          await recordBreakaway({ buyers, codes, email: e, sid, lang: s.metadata?.lang, secret: env.COOKIE_SECRET });
          email = e; ok = true;
        }
      } catch (e) { console.error('[breakaway-program] stripe', e.message); }
    }

    let giftOk = false;
    if (!ok) {
      const g = await verifyToken(env.COOKIE_SECRET, ck[GIFT_COOKIE]);
      if (g && String(g.email).startsWith('code:') && (await codeIsGood(codes, String(g.email).slice(5), ownerSha))) {
        ok = true; giftOk = true;
      }
    }

    const t = T[lang];
    if (!ok) {
      const body = `<div class="logo">BREAK<span>AWAY</span></div><h1 style="margin-top:18px">${esc(t.lockH)}</h1><p>${esc(t.lockP)}</p>
<a class="btn" href="/restore">${esc(t.lockRestore)}</a><a class="btn alt" href="/redeem-breakaway?l=${lang}">${esc(t.lockGift)}</a>
<p class="s"><a href="${salesPath(lang)}">${esc(t.lockBuy)} &rarr;</a></p>`;
      return new Response(shell({ lang, title: t.lockTitle, body }), { status: 403, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
    }

    let html;
    try { html = await page(lang); } catch (e) { console.error('[breakaway-program] unseal', e.message); html = null; }
    if (!html) return new Response('The program is being updated. Try again in a minute, or write to elitehockeydrills@gmail.com.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

    const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' });
    headers.append('Set-Cookie', `bk_lang=${lang}; Path=/; Secure; SameSite=Lax; Max-Age=${YEAR}`);
    if (email && !giftOk) headers.append('Set-Cookie', cookie(COOKIE_NAME, await makeToken(env.COOKIE_SECRET, email), YEAR));
    return new Response(html, { status: 200, headers });
  };
}

export default makeHandler();
