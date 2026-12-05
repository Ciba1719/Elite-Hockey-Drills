// GET or POST /api/gift-checkout?lang=..&src=.. -> opens Stripe's payment page for the gift:
// one payment for one year of the app (no subscription), in the currency of the page's language.
// The price is set here from netlify/lib/gift-texts.mjs, so nothing has to exist in Stripe.
// After payment Stripe sends the buyer to /gift/thanks and calls /api/webhook (kind = gift).
import { stripe } from '../lib/paywall.mjs';
import { PRICE, MAX_QTY, giftPath, pickLang, T } from '../lib/gift-texts.mjs';
import { cleanSrc } from '../lib/gift.mjs';

export const config = { path: '/api/gift-checkout' };

export function makeHandler({ stripeImpl = stripe, env = process.env } = {}) {
  return async (req) => {
    const url = new URL(req.url);
    let lang = url.searchParams.get('lang');
    let src = url.searchParams.get('src');
    if (req.method === 'POST') {
      try { const f = await req.formData(); lang = f.get('lang') || lang; src = f.get('src') || src; } catch { /* no form: use the query */ }
    }
    lang = pickLang(lang);
    src = cleanSrc(src);
    const p = PRICE[lang];
    const back = `${url.origin}${giftPath(lang)}`;
    try {
      const session = await stripeImpl(env.STRIPE_SECRET_KEY, 'POST', 'checkout/sessions', {
        mode: 'payment',
        locale: lang,
        submit_type: 'pay',
        'line_items[0][quantity]': '1',
        'line_items[0][adjustable_quantity][enabled]': 'true',
        'line_items[0][adjustable_quantity][minimum]': '1',
        'line_items[0][adjustable_quantity][maximum]': String(MAX_QTY),
        'line_items[0][price_data][currency]': p.cur,
        'line_items[0][price_data][unit_amount]': String(p.amount),
        'line_items[0][price_data][product_data][name]': T[lang].cardTitle,
        'line_items[0][price_data][product_data][description]': T[lang].priceNote,
        'metadata[kind]': 'gift',
        'metadata[lang]': lang,
        'metadata[src]': src,
        'metadata[unit]': String(p.amount),
        success_url: `${url.origin}/gift/thanks?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${back}?src=${src}`,
      });
      return Response.redirect(session.url, 303);
    } catch (e) {
      console.error(`[gift-checkout] ${e?.message || e}`);
      return Response.redirect(`${back}?pay=failed`, 303);
    }
  };
}

export default makeHandler();
