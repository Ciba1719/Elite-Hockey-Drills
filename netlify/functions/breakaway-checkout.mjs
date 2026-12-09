// GET or POST /api/breakaway-checkout?lang=..&src=.. -> Stripe's payment page for BREAKAWAY.
// One payment, price from netlify/lib/breakaway.mjs (Christmas price until 31 Dec, then regular),
// in the currency of the page's language. Nothing has to exist in Stripe.
import { stripe } from '../lib/paywall.mjs';
import { T, pickLang, priceNow, salesPath, cleanSrc } from '../lib/breakaway.mjs';

export const config = { path: '/api/breakaway-checkout' };
const CRAWLER = /googlebot|bingbot|yandex|duckduckbot|baiduspider|applebot|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|facebookexternalhit|headlesschrome|crawler|spider/i;

export function makeHandler({ stripeImpl = stripe, env = process.env, now = () => Date.now() } = {}) {
  return async (req) => {
    const url = new URL(req.url);
    let lang = url.searchParams.get('lang');
    let src = url.searchParams.get('src');
    let place = url.searchParams.get('place');
    // tap=1: the page saw a finger, a mouse or a key on the buy button (a robot following the link has none)
    const tap = url.searchParams.get('tap') === '1';
    if (req.method === 'POST') {
      try { const f = await req.formData(); lang = f.get('lang') || lang; src = f.get('src') || src; place = f.get('place') || place; } catch { /* use the query */ }
    }
    lang = pickLang(lang);
    src = cleanSrc(src);
    // which buy button on the page (hero, price card...). Only for the owner's morning summary.
    place = String(place || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
    // A search engine that follows the pay link opens a payment page too. It is let through
    // (never risk a real buyer), only marked, so the summary does not count it as a buy press.
    const bot = CRAWLER.test(req.headers.get('user-agent') || '');
    const p = priceNow(lang, now());
    const back = `${url.origin}${salesPath(lang)}`;
    try {
      const params = {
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
        ...(place ? { 'metadata[place]': place } : {}),
        ...(bot ? { 'metadata[bot]': '1' } : {}),
        ...(tap ? { 'metadata[tap]': '1' } : {}),
        allow_promotion_codes: 'true',
        success_url: `${url.origin}/breakaway/thanks?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${back}?src=${src}&back=1`, // back=1: came back from the payment page, not a new visit
      };
      // Under the Pay button: the same promise as on the sales page ("One payment. Yours to keep.
      // 30-day money back."), at the moment somebody decides. If Stripe ever refuses that extra
      // line, the payment page is opened without it: a buyer must never be stopped by a sentence.
      const make = (extra) => stripeImpl(env.STRIPE_SECRET_KEY, 'POST', 'checkout/sessions', { ...params, ...extra });
      let session;
      try {
        session = await make({ 'custom_text[submit][message]': T[lang].priceAfter });
      } catch (e) {
        console.error(`[breakaway-checkout] with the line under the button: ${e?.message || e}`);
        session = await make({});
      }
      return Response.redirect(session.url, 303);
    } catch (e) {
      console.error(`[breakaway-checkout] ${e?.message || e}`);
      return Response.redirect(`${back}?pay=failed&src=${src}`, 303);
    }
  };
}

export default makeHandler();
