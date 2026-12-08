// POST /api/webhook -> Stripe sends checkout.session.completed here.
// Source of truth for "who paid" (even if the buyer closes the tab before redirect),
// recorded per program, and the sole proactive sender of the "your program" email.
import { getStore } from '@netlify/blobs';
import { hmacHex, timingSafeEqual, makeToken, sendAccessEmail, getProgram, programById, recordPurchase } from '../lib/paywall.mjs';
import { fulfilGift } from '../lib/gift.mjs';
import { recordBreakaway, sendBreakawayEmail, programLink } from '../lib/breakaway.mjs';

export const config = { path: '/api/webhook' };

export default async (req) => {
  const sigHeader = req.headers.get('stripe-signature') || '';
  const body = await req.text();

  const parts = {};
  sigHeader.split(',').forEach((kv) => {
    const i = kv.indexOf('=');
    if (i > 0) parts[kv.slice(0, i)] = kv.slice(i + 1);
  });
  if (!parts.t || !parts.v1) return new Response('Bad signature', { status: 400 });

  const expected = await hmacHex(process.env.STRIPE_WEBHOOK_SECRET, `${parts.t}.${body}`);
  if (!timingSafeEqual(expected, parts.v1)) return new Response('Invalid signature', { status: 400 });

  let event;
  try { event = JSON.parse(body); } catch { return new Response('Bad JSON', { status: 400 }); }

  if (event.type === 'checkout.session.completed') {
    const s = event.data.object;
    // A gift (a year of the app, /gift page) is not a program purchase: make its code(s),
    // email the buyer, and stop here. Never a 500: Stripe would call again.
    if (s.metadata?.kind === 'gift') {
      if (s.payment_status === 'paid') {
        try {
          await fulfilGift({ session: s, store: getStore({ name: 'gifts', consistency: 'strong' }) });
        } catch (e) {
          console.error('gift fulfil failed:', e.message);
        }
      }
      return new Response('ok', { status: 200 });
    }
    // BREAKAWAY (the 6-week Christmas break program): record the buyer + gift code and send
    // the link in the buyer's language. Never a 500: Stripe would call again.
    if (s.metadata?.kind === 'breakaway') {
      const email = (s.customer_details?.email || '').trim().toLowerCase();
      if (s.payment_status === 'paid' && email) {
        try {
          const lang = s.metadata?.lang;
          const rec = await recordBreakaway({ buyers: getStore('buyers'), codes: getStore({ name: 'breakaway-codes', consistency: 'strong' }), email, sid: s.id, lang, secret: process.env.COOKIE_SECRET });
          const origin = process.env.SITE_URL || new URL(req.url).origin;
          const token = await makeToken(process.env.COOKIE_SECRET, email, 60 * 60 * 24 * 365 * 10);
          await sendBreakawayEmail({ to: email, lang: rec.lang, link: programLink(origin, rec.lang, token), code: rec.code });
        } catch (e) {
          console.error('breakaway fulfil failed:', e.message);
        }
      }
      return new Response('ok', { status: 200 });
    }
    if (s.payment_status === 'paid') {
      const email = (s.customer_details?.email || '').trim().toLowerCase();
      if (email) {
        const id = getProgram(s.metadata?.program);
        await recordPurchase(getStore('buyers'), email, id, s.id);
        // Send the "your program, forever" email. Best-effort: never let an email
        // failure 500 the webhook, or Stripe will retry and re-send.
        try {
          const origin = process.env.SITE_URL || new URL(req.url).origin;
          const token = await makeToken(process.env.COOKIE_SECRET, email, 60 * 60 * 24 * 365 * 10);
          const prog = programById(id);
          await sendAccessEmail({
            to: email,
            name: s.customer_details?.name,
            link: `${origin}/program?p=${id}&t=${token}`,
            programName: prog.name,
            programAge: prog.age,
          });
        } catch (e) {
          console.error('access email failed:', e.message);
        }
      }
    }
  }

  return new Response('ok', { status: 200 });
};
