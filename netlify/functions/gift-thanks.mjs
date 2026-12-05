// GET /gift/thanks?session_id=...  -> after Stripe: checks the payment, makes the gift code(s)
//                                     (same ones the webhook makes) and shows them.
// GET /gift/card?c=CODE&l=lang      -> the printable gift card for one code.
import { getStore } from '@netlify/blobs';
import { stripe } from '../lib/paywall.mjs';
import { T, pickLang, giftPath } from '../lib/gift-texts.mjs';
import { fulfilGift, thanksPage, cardPage, messagePage, normCode, getGift } from '../lib/gift.mjs';

export const config = { path: ['/gift/thanks', '/gift/card'] };

const html = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });

export function makeHandler({
  stripeImpl = stripe,
  store = () => getStore({ name: 'gifts', consistency: 'strong' }),
  env = process.env,
  fetchImpl = (...a) => fetch(...a),
  now = () => Date.now(),
} = {}) {
  return async (req) => {
    const url = new URL(req.url);

    if (url.pathname.endsWith('/card')) {
      const lang = pickLang(url.searchParams.get('l'));
      const code = normCode(url.searchParams.get('c'));
      let gift = null;
      try { gift = code ? await getGift(store(), code) : null; } catch (e) { console.error(`[gift-card] ${e?.message || e}`); }
      if (!gift) return html(messagePage(lang, T[lang].errUnknown), 404);
      return html(cardPage({ lang: url.searchParams.get('l') ? lang : pickLang(gift.lang), code }));
    }

    const sid = url.searchParams.get('session_id') || '';
    if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return Response.redirect(`${url.origin}${giftPath('en')}`, 302);
    try {
      const session = await stripeImpl(env.STRIPE_SECRET_KEY, 'GET', `checkout/sessions/${sid}`);
      const lang = pickLang(session.metadata?.lang);
      if (session.metadata?.kind !== 'gift') return Response.redirect(`${url.origin}${giftPath('en')}`, 302);
      if (session.payment_status !== 'paid') return html(messagePage(lang, T[lang].notPaid), 402);
      const done = await fulfilGift({ session, store: store(), env, fetchImpl, now });
      return html(thanksPage({ lang, codes: done.codes, email: done.email, emailed: done.emailed, session }));
    } catch (e) {
      console.error(`[gift-thanks] ${e?.message || e}`);
      return html(messagePage('en', T.en.notPaid), 500);
    }
  };
}

export default makeHandler();
