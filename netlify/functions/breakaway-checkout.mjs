// GET or POST /api/breakaway-checkout?lang=..&src=.. -> Stripe's payment page for BREAKAWAY.
// One payment, price from netlify/lib/breakaway.mjs (Christmas price until 31 Dec, then regular),
// in the currency of the page's language. Nothing has to exist in Stripe.
import { stripe } from '../lib/paywall.mjs';
import { T, pickLang, priceNow, salesPath, cleanSrc } from '../lib/breakaway.mjs';

export const config = { path: '/api/breakaway-checkout' };

export function makeHandler({ stripeImpl = stripe, env = process.env, now = () => Date.now() } = {}) {
  return async (req) => {
    const url = new URL(req.url);
    let lang = url.searchParams.get('lang');
    let src = url.searchParams.get('src');
    if (req.method === 'POST') {
      try { const f = await req.formData(); lang = f.get('lang') || lang; src = f.get('src') || src; } catch { /* use the query */ }
    }
    lang = pickLang(lang);
    src = cleanSrc(src);
    const p = priceNow(lang, now());
    const back = `${url.origin}${salesPath(lang)}`;
    try {
      const session = await stripeImpl(env.STRIPE_SECRET_KEY, 'POST', 'checkout/sessions', {
        mode: 'payment',
        locale: lang,
        submit_type: 'pay',
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': p.cur,
        'line_items[0][price_data][unit_amount]': String(p.amount),
        'line_items[0][price_data][product_data][name]': 'BREAKAWAY',
        'line_items[0][price_data][product_data][description]': T[lang].payDesc,
        'line_items[0][price_data][product_data][images][0]': `${url.origin}/assets/breakaway/stripe.jpg`,
        'metadata[kind]': 'breakaway',
        'metadata[program]': 'breakaway',
        'metadata[lang]': lang,
        'metadata[src]': src,
        'metadata[price]': p.xmas ? 'xmas' : 'regular',
        allow_promotion_codes: 'true',
        success_url: `${url.origin}/breakaway/thanks?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${back}?src=${src}`,
      });
      return Response.redirect(session.url, 303);
    } catch (e) {
      console.error(`[breakaway-checkout] ${e?.message || e}`);
      return Response.redirect(`${back}?pay=failed&src=${src}`, 303);
    }
  };
}

export default makeHandler();
