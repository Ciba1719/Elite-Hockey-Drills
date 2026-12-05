// The gift: a year of the app bought on the website and handed over as a code (2026-12-05).
//
// How it hangs together:
//   /gift                 static page (built by _build_gift_page.mjs), button -> /api/gift-checkout
//   /api/gift-checkout    opens Stripe's payment page (one payment, the year's price, no renewal)
//   Stripe -> /api/webhook  (metadata.kind = "gift")  and  the buyer's browser -> /gift/thanks
//                         both call fulfilGift(): the same payment always gives the same code(s),
//                         the buyer's email goes out once, the owner gets a note
//   /gift/card?c=CODE     the printable card
//   /redeem               static page, form -> /api/gift-redeem: the player gives code + app email,
//                         the owner gets "switch on one year for <email>", the player a confirmation
// The year itself is switched on by hand on RevenueCat's customer page (see HockeyAPP/docs/GIFT.md).
// Storage: Netlify Blobs store "gifts"  (gift-<CODE>, sid-<Stripe session id>, ip-<hash>-<hour>).
import { T, PRICE, MAX_QTY, CONTACT, SITE, giftPath, redeemPath, pickLang } from './gift-texts.mjs';
import { hmacHex } from './paywall.mjs';

export const OWNER_EMAIL = 'elitehockeydrills@gmail.com';
const EMAIL_FROM = 'Elite Hockey Drills <access@elitehockeydrills.com>';
export const VALID_UNTIL = Date.UTC(2028, 0, 1); // codes work until the end of 31 Dec 2027
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, no 1/I: easy to read off a card

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);
export const isEmail = (s) => typeof s === 'string' && s.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
export const clean = (s, max = 120) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
export const cleanSrc = (s) => String(s || 'gift').replace(/[^\w-]/g, '').slice(0, 40) || 'gift';

// The code for gift number i of one payment. Worked out from the payment itself, so the
// webhook and the thanks page always arrive at the same code, however often they run.
export async function codeFor(secret, sid, i) {
  const hex = await hmacHex(secret, `gift:${sid}:${i}`);
  let out = '';
  for (let k = 0; k < 8; k++) out += ALPHA[parseInt(hex.slice(k * 2, k * 2 + 2), 16) % 32];
  return `EHD-${out.slice(0, 4)}-${out.slice(4)}`;
}
// What a person typed -> "EHD-XXXX-XXXX", or null when it cannot be a code.
export function normCode(s) {
  let c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length === 11 && c.startsWith('EHD')) c = c.slice(3);
  if (c.length !== 8 || [...c].some((ch) => !ALPHA.includes(ch))) return null;
  return `EHD-${c.slice(0, 4)}-${c.slice(4)}`;
}
const readJSON = async (store, key) => { const v = await store.get(key); try { return v ? JSON.parse(v) : null; } catch { return null; } };
export const getGift = (store, code) => readJSON(store, `gift-${code}`);
export const cardUrl = (code, lang) => `${SITE}/gift/card?c=${code}&l=${lang}`;
export const redeemUrl = (lang) => `${SITE}${redeemPath(lang)}`;
const shortUrl = (u) => u.replace(/^https:\/\//, '');
const amountLabel = (minor, cur) => `${(Number(minor) / 100).toFixed(2)} ${String(cur || '').toUpperCase()}`;

async function sendMail({ env, fetchImpl, to, replyTo, subject, text, html }) {
  if (!env.RESEND_API_KEY || !to) return false;
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], reply_to: replyTo, subject, text, ...(html ? { html } : {}) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text().catch(() => '')}`);
  return true;
}

// ── The buyer's email ────────────────────────────────────────────────────────
export function buyerEmail(lang, codes) {
  const t = T[lang];
  const text = [
    t.mailLead, '',
    ...codes.flatMap((c) => [`${t.codeLabel}: ${c}`, `${t.mailCard}: ${cardUrl(c, lang)}`, '']),
    `${t.useH}:`, t.how[2], '', t.valid, '', t.mailQuestions, '', 'Elite Hockey Drills',
  ].join('\n');
  const f = 'font-family:Arial,Helvetica,sans-serif;';
  const blocks = codes.map((c) => `
<tr><td style="padding:18px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E8B777;border-radius:12px;">
<tr><td style="padding:16px 18px 4px;${f}font-size:11px;font-weight:700;letter-spacing:2px;color:#E8B777;text-transform:uppercase;">${esc(t.codeLabel)}</td></tr>
<tr><td style="padding:0 18px 14px;font-family:'Courier New',Courier,monospace;font-size:26px;font-weight:700;letter-spacing:2px;color:#ECEDEF;">${c}</td></tr>
<tr><td style="padding:0 18px 18px;"><a href="${cardUrl(c, lang)}" style="display:inline-block;background:#E8B777;color:#1A0F00;text-decoration:none;font-weight:700;font-size:15px;${f}padding:12px 22px;border-radius:100px;">${esc(t.mailCard)}</a></td></tr>
</table></td></tr>`).join('');
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 14px;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#0E0E13;border:1px solid #25252E;border-radius:16px;">
<tr><td style="padding:28px 32px 0;text-align:center;${f}font-weight:700;letter-spacing:3px;font-size:15px;color:#E8B777;">ELITE HOCKEY DRILLS</td></tr>
<tr><td style="padding:22px 32px 0;"><h1 style="margin:0 0 12px;${f}font-size:25px;line-height:1.25;color:#ECEDEF;">${esc(t.thanksH)}</h1>
<p style="margin:0;${f}font-size:15px;line-height:1.6;color:#C8CCD3;">${esc(t.mailLead)}</p></td></tr>${blocks}
<tr><td style="padding:24px 32px 0;${f}font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#ECEDEF;">${esc(t.useH)}</td></tr>
<tr><td style="padding:8px 32px 0;${f}font-size:15px;line-height:1.6;color:#C8CCD3;">${esc(t.how[2])}</td></tr>
<tr><td style="padding:12px 32px 0;${f}font-size:13px;line-height:1.6;color:#9398A2;">${esc(t.valid)}</td></tr>
<tr><td style="padding:22px 32px;"><div style="height:1px;background:#1B1B22;line-height:1px;font-size:0;">&nbsp;</div></td></tr>
<tr><td style="padding:0 32px 30px;${f}font-size:12px;line-height:1.6;color:#5A5F6B;">${esc(t.mailQuestions)}<br>&copy; Elite Hockey Drills</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: t.mailSubject, text, html };
}

// ── After a payment: make the code(s), email the buyer once, tell the owner ──
// Safe to call any number of times for the same Stripe session.
export async function fulfilGift({ session, store, env = process.env, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) {
  const sid = session.id;
  const lang = pickLang(session.metadata?.lang);
  const unit = Number(session.metadata?.unit) || PRICE[lang].amount;
  const qty = Math.min(MAX_QTY, Math.max(1, Math.round((Number(session.amount_subtotal) || unit) / unit)));
  const email = String(session.customer_details?.email || '').trim().toLowerCase();
  const codes = [];
  for (let i = 0; i < qty; i++) codes.push(await codeFor(env.COOKIE_SECRET, sid, i));

  const sidKey = `sid-${sid}`;
  const record = { codes, lang, buyer: email, at: now(), emailed: false };
  const prev = await readJSON(store, sidKey);
  let mine = false; // is this the call that sends the email?
  if (!prev) {
    for (const code of codes) {
      if (!(await store.get(`gift-${code}`))) {
        await store.set(`gift-${code}`, JSON.stringify({
          code, sid, lang, buyer: email, buyerName: clean(session.customer_details?.name, 80),
          paidAt: new Date(now()).toISOString(), currency: session.currency || PRICE[lang].cur, unit,
          src: cleanSrc(session.metadata?.src),
        }));
      }
    }
    const r = await store.set(sidKey, JSON.stringify(record), { onlyIfNew: true });
    mine = !(r && r.modified === false);
  } else if (!prev.emailed && now() - (prev.at || 0) > 30000) {
    mine = true; // an earlier try could not send the email: try again
  }

  let emailed = !!prev?.emailed;
  if (mine) {
    try {
      emailed = await sendMail({ env, fetchImpl, to: email, replyTo: CONTACT, ...buyerEmail(lang, codes) });
      if (emailed) await store.set(sidKey, JSON.stringify({ ...record, at: prev?.at || record.at, emailed: true }));
    } catch (e) { console.error(`[gift] buyer email: ${e?.message || e}`); }
    if (!prev) {
      try {
        await sendMail({
          env, fetchImpl, to: env.GIFT_NOTIFY_TO || OWNER_EMAIL, replyTo: email || undefined,
          subject: `Gift sold: ${qty} x one year of the app (${amountLabel(session.amount_total, session.currency)})`,
          text: [
            `Buyer: ${clean(session.customer_details?.name, 80) || '-'} <${email || 'no email'}>`,
            `Paid: ${amountLabel(session.amount_total, session.currency)}`,
            `Page language: ${lang}`, `Came from: ${cleanSrc(session.metadata?.src)}`,
            `Code${qty > 1 ? 's' : ''}: ${codes.join(', ')}`,
            `Buyer got the email: ${emailed ? 'yes' : 'NO (send the code by hand)'}`,
            '', 'Nothing to do now. You get another email when the player uses the code.',
          ].join('\n'),
        });
      } catch (e) { console.error(`[gift] owner note: ${e?.message || e}`); }
    }
  }
  return { codes, lang, email, qty, emailed, first: !prev };
}

// ── The player uses a code ───────────────────────────────────────────────────
// -> { ok: true } or { error, status }. The owner is told first: a redemption nobody
// hears about would never be switched on.
export async function redeemGift({ code, email, lang, store, env = process.env, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) {
  const gift = await getGift(store, code);
  if (!gift) return { error: 'unknown_code', status: 404 };
  if (gift.redeemedBy) return gift.redeemedBy === email ? { ok: true, again: true } : { error: 'already_used', status: 409 };
  if (now() >= VALID_UNTIL) return { error: 'expired', status: 410 };
  let told = false;
  try {
    told = await sendMail({
      env, fetchImpl, to: env.GIFT_NOTIFY_TO || OWNER_EMAIL, replyTo: email,
      subject: `Gift code used: switch on one year for ${email}`,
      text: [
        `Player's app email: ${email}`,
        `Code: ${code}`,
        `Bought by: ${gift.buyer || '-'} on ${String(gift.paidAt || '').slice(0, 10)}`,
        `Page language: ${lang}`,
        '',
        'To do within 24 hours: on RevenueCat, open Customers, find this email, and give the',
        '"premium" entitlement for 1 year. If no customer has this email yet, the player has',
        'not set up the app: reply to this email and ask them to do that first.',
        '',
        'Reply to this email to write to the player.',
      ].join('\n'),
    });
  } catch (e) { console.error(`[gift] redeem note: ${e?.message || e}`); }
  if (!told) return { error: 'not_delivered', status: 502 };
  await store.set(`gift-${code}`, JSON.stringify({ ...gift, redeemedBy: email, redeemedAt: new Date(now()).toISOString(), redeemLang: lang }));
  try {
    const t = T[lang];
    await sendMail({ env, fetchImpl, to: email, replyTo: CONTACT, subject: t.pMailSubject, text: [t.pMailBody, '', t.mailQuestions, '', 'Elite Hockey Drills'].join('\n') });
  } catch (e) { console.error(`[gift] player email: ${e?.message || e}`); }
  return { ok: true };
}

// ── Pages the functions render: after payment, and the printable card ────────
const shell = (lang, title, body, head = '') => `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#070708" />
<meta name="robots" content="noindex" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<title>${esc(title)}</title>
${head}<style>
  :root { --bg:#070708; --card:#101015; --line:#23232c; --fg:#f2f5f9; --mut:#a6acb4; --gold:#eeb158; --ice:#4fc3f7; }
  * { box-sizing:border-box; }
  html,body { margin:0; background:var(--bg); color:var(--fg); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif; -webkit-text-size-adjust:100%; }
  main { max-width:620px; margin:0 auto; padding:36px 16px 56px; }
  .brand { font-size:13px; letter-spacing:.18em; text-transform:uppercase; color:var(--mut); text-decoration:none; }
  .kicker { display:block; margin-top:26px; font-size:12px; font-weight:700; letter-spacing:.2em; text-transform:uppercase; color:var(--gold); }
  h1 { font-size:32px; line-height:1.1; margin:10px 0 14px; font-weight:900; }
  h2 { font-size:15px; letter-spacing:.14em; text-transform:uppercase; margin:34px 0 10px; }
  p { color:var(--mut); font-size:16.5px; line-height:1.55; margin:0 0 14px; }
  a { color:var(--ice); }
  .gift { background:var(--card); border:1px solid var(--gold); border-radius:14px; padding:18px 16px; margin:18px 0 0; }
  .gift small { display:block; font-size:12px; font-weight:700; letter-spacing:.16em; text-transform:uppercase; color:var(--gold); }
  .code { font-family:ui-monospace,Menlo,Consolas,"Courier New",monospace; font-size:30px; font-weight:800; letter-spacing:.06em; margin:6px 0 14px; overflow-wrap:anywhere; }
  .btn { display:inline-block; padding:14px 22px; border:0; border-radius:12px; background:var(--gold); color:#121212; font:inherit; font-size:16px; font-weight:800; text-decoration:none; cursor:pointer; }
  .note { font-size:14px; }
  @media (max-width:380px) { h1 { font-size:27px; } .code { font-size:25px; } }
</style>
</head>
<body>
${body}
</body>
</html>
`;
const homeLink = (l) => (l === 'en' ? '/' : `/${l}/`);
const mailto = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;

export function thanksPage({ lang, codes, email, emailed, session }) {
  const t = T[lang];
  const purchase = session ? {
    transaction_id: session.id, value: Number(session.amount_total || 0) / 100, currency: String(session.currency || '').toUpperCase(),
    items: [{ item_id: 'gift_year', item_name: 'Gift: one year of the app', quantity: codes.length }],
  } : null;
  const head = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-JH623WRMN8"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-JH623WRMN8');${purchase ? `gtag('event','purchase',${JSON.stringify(purchase).replace(/</g, '\\u003c')});` : ''}</script>
`;
  return shell(lang, `${t.thanksH} Elite Hockey Drills`, `<main>
  <a class="brand" href="${homeLink(lang)}">Elite Hockey Drills</a>
  <span class="kicker">${esc(t.paid)}</span>
  <h1>${esc(t.thanksH)}</h1>
  <p>${esc(t.thanksLead)}</p>
${codes.map((c) => `  <div class="gift">
    <small>${esc(t.codeLabel)}</small>
    <div class="code">${c}</div>
    <a class="btn" href="/gift/card?c=${c}&amp;l=${lang}" target="_blank" rel="noopener">${esc(t.print)}</a>
  </div>`).join('\n')}
${emailed && email ? `  <p class="note" style="margin-top:16px">${esc(fill(t.emailed, { email }))}</p>` : ''}
  <h2>${esc(t.useH)}</h2>
  <p>${esc(t.how[2])}</p>
  <p class="note">${esc(t.valid)}</p>
  <h2>${esc(t.contactH)}</h2>
  <p>${fill(esc(t.contact), { email: mailto })}</p>
</main>`, head);
}

export function messagePage(lang, text) {
  const t = T[lang];
  return shell(lang, 'Elite Hockey Drills', `<main>
  <a class="brand" href="${homeLink(lang)}">Elite Hockey Drills</a>
  <p style="margin-top:28px">${fill(esc(text), { email: mailto })}</p>
  <p><a href="${giftPath(lang)}">${esc(t.h1)}</a></p>
</main>`);
}

// The printable card: white, so it costs little ink. One card per code.
export function cardPage({ lang, code }) {
  const t = T[lang];
  const where = shortUrl(redeemUrl(lang));
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<title>${esc(t.cardTitle)}</title>
<style>
  * { box-sizing:border-box; }
  html,body { margin:0; background:#e9e9ec; color:#111; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Arial,sans-serif; }
  .bar { text-align:center; padding:18px 12px 0; }
  .bar button { padding:13px 26px; border:0; border-radius:12px; background:#111; color:#fff; font:inherit; font-size:16px; font-weight:800; cursor:pointer; }
  .card { width:min(148mm, calc(100% - 24px)); margin:18px auto 28px; background:#fff; border:2.5px solid #c8922f; border-radius:14px; padding:26px 26px 24px; }
  .brand { font-size:12px; font-weight:800; letter-spacing:.24em; text-transform:uppercase; color:#a8741a; }
  h1 { font-size:30px; line-height:1.1; font-weight:900; margin:14px 0 8px; }
  .sub { font-size:15.5px; line-height:1.45; color:#333; margin:0 0 20px; }
  .names { display:flex; gap:18px; margin:0 0 22px; }
  .names div { flex:1; font-size:13px; font-weight:700; color:#555; border-bottom:1.5px solid #111; padding-bottom:22px; }
  .lab { font-size:11px; font-weight:800; letter-spacing:.2em; text-transform:uppercase; color:#a8741a; }
  .code { font-family:ui-monospace,Menlo,Consolas,"Courier New",monospace; font-size:32px; font-weight:800; letter-spacing:.06em; margin:4px 0 16px; }
  .how { font-size:14.5px; line-height:1.5; color:#333; margin:0; }
  .how b { display:block; color:#111; font-size:16px; overflow-wrap:anywhere; }
  .coach { font-size:12px; color:#666; margin:18px 0 0; }
  @media print {
    html,body { background:#fff; }
    .bar { display:none; }
    .card { margin:10mm auto; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  }
</style>
</head>
<body>
<div class="bar"><button type="button" onclick="window.print()">${esc(t.print)}</button></div>
<div class="card">
  <div class="brand">Elite Hockey Drills</div>
  <h1>${esc(t.cardTitle)}</h1>
  <p class="sub">${esc(t.cardSub)}</p>
  <div class="names"><div>${esc(t.cardFor)}</div><div>${esc(t.cardFrom)}</div></div>
  <div class="lab">${esc(t.codeLabel)}</div>
  <div class="code">${code}</div>
  <p class="how">${esc(t.cardHow)} <b>${where}</b></p>
  <p class="coach">Coach David Ciboch, M.Ed. · iOS · Android</p>
</div>
</body>
</html>
`;
}
