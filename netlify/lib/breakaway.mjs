// BREAKAWAY — the 6-week Christmas break program (Dec 2026). Shared code for its pages:
//   /breakaway (static sales page, built by _build_breakaway_page.mjs)
//   /api/breakaway-checkout   Stripe payment page (price set here, nothing to create in Stripe)
//   /breakaway/thanks         after payment: access cookie, open button, gift code + card
//   /breakaway/program        the paid program (encrypted in netlify/private/breakaway-sealed.mjs)
//   /breakaway/card           printable gift card
//   /redeem-breakaway         the player types a gift code
//   /api/seal                 encrypts a page for the repo (the repo is public)
// The program source is NOT in the repo: see _breakaway/ on the owner's computer.
import en from './breakaway-i18n/en.mjs';
import cs from './breakaway-i18n/cs.mjs';
import sv from './breakaway-i18n/sv.mjs';
import de from './breakaway-i18n/de.mjs';
import fi from './breakaway-i18n/fi.mjs';
import ru from './breakaway-i18n/ru.mjs';

export const ID = 'breakaway';
export const LANGS = ['en', 'cs', 'sv', 'de', 'fi', 'ru'];
export const T = { en, cs, sv, de, fi, ru };
export const CONTACT = 'elitehockeydrills@gmail.com';

// Christmas price until the end of 31 December 2026 in Toronto (05:00 UTC on 1 January),
// then the regular price. The sales page and the payment both read this.
export const XMAS_END = Date.parse('2027-01-01T05:00:00Z');
export const PRICE = {
  en: { cur: 'usd', xmas: 4900, regular: 6900, xl: '$49', rl: '$69' },
  ru: { cur: 'usd', xmas: 4900, regular: 6900, xl: '$49', rl: '$69' },
  cs: { cur: 'czk', xmas: 119000, regular: 169000, xl: '1 190 Kč', rl: '1 690 Kč' },
  sv: { cur: 'sek', xmas: 54900, regular: 74900, xl: '549 kr', rl: '749 kr' },
  de: { cur: 'eur', xmas: 4900, regular: 6900, xl: '49 €', rl: '69 €' },
  fi: { cur: 'eur', xmas: 4900, regular: 6900, xl: '49 €', rl: '69 €' },
};
export function priceNow(lang, now = Date.now()) {
  const p = PRICE[pickLang(lang)];
  const xmas = now < XMAS_END;
  return { cur: p.cur, amount: xmas ? p.xmas : p.regular, label: xmas ? p.xl : p.rl, xmas };
}

export function pickLang(l) {
  const s = String(l || '').toLowerCase().slice(0, 2);
  return LANGS.includes(s) ? s : 'en';
}
export function langFromHeader(req) {
  const h = (req.headers.get('accept-language') || '').toLowerCase();
  for (const part of h.split(',')) {
    const l = part.trim().slice(0, 2);
    if (LANGS.includes(l)) return l;
  }
  return 'en';
}
export const salesPath = (l) => (l === 'en' ? '/breakaway' : `/${l}/breakaway`);
export const cleanSrc = (s) => String(s || 'site').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'site';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);

// ---------- encryption of the program pages (AES-GCM, key derived from COOKIE_SECRET) ----------
const enc = new TextEncoder();
const dec = new TextDecoder();
async function sealKey(secret) {
  if (!secret) throw new Error('COOKIE_SECRET missing');
  const hk = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const raw = await crypto.subtle.sign('HMAC', hk, enc.encode('breakaway-seal-v1'));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (b) => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export async function seal(secret, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(secret), enc.encode(text)));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return toB64(out);
}
export async function unseal(secret, b64) {
  const all = fromB64(b64);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, await sealKey(secret), all.subarray(12));
  return dec.decode(pt);
}

// ---------- buyers and gift codes (Netlify Blobs) ----------
// buyers store: buyer:<email>:breakaway -> { sid, program, t, lang, code }  (same key scheme as the
// other programs, so /restore finds it). codes store "breakaway-codes": code:<CODE> -> { email, lang }.
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const c = [...r].map((b) => ALPHA[b % ALPHA.length]).join('');
  return `BRK-${c.slice(0, 4)}-${c.slice(4)}`;
}
export const normCode = (s) => {
  const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = c.startsWith('BRK') ? c.slice(3) : c;
  return body.length === 8 ? `BRK-${body.slice(0, 4)}-${body.slice(4)}` : '';
};
// The owner's own code: works like a gift code, on any device, never sold. The repo is public,
// so only its SHA-256 is here; the code itself is in _breakaway/owner-code.txt (private folder).
export const OWNER_CODE_SHA256 = '7f80446ffeee80cd5f9993e1aa0a11f5069be3843780e6cf371e90faa3228420';
export async function isOwnerCode(code, sha = OWNER_CODE_SHA256) {
  if (!code || !sha) return false;
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('') === sha;
}
// A gift code is good if it was sold (codes store) or it is the owner's code.
export async function codeIsGood(codes, code, ownerSha = OWNER_CODE_SHA256) {
  if (!code) return false;
  if (await isOwnerCode(code, ownerSha)) return true;
  return !!(await codes.get(`code:${code}`, { type: 'json' }).catch(() => null));
}
// The gift code of one payment is worked out from the payment itself (its Stripe session id and
// the site's secret). The thank-you page and Stripe's webhook arrive in the same second and both
// record the purchase: this way they always come to the SAME code. (A random code could end up
// different on the thank-you page and in the email.) Nobody can work a code out without the secret.
export async function codeFor(secret, sid) {
  if (!secret || !sid) return newCode();
  const hk = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const d = new Uint8Array(await crypto.subtle.sign('HMAC', hk, new TextEncoder().encode(`breakaway-code:${sid}`)));
  const c = [...d.subarray(0, 8)].map((b) => ALPHA[b % ALPHA.length]).join('');
  return `BRK-${c.slice(0, 4)}-${c.slice(4)}`;
}
// Records the purchase once and returns the buyer record (with the gift code of THIS payment).
// A second payment with the same email (a second player) gets its own code: the first one stays
// the record's main code, the others are listed in `more`.
export async function recordBreakaway({ buyers, codes, email, sid, lang, secret = process.env.COOKIE_SECRET }) {
  const key = `buyer:${email}:${ID}`;
  const old = await buyers.get(key, { type: 'json' }).catch(() => null);
  if (old && old.code) {
    if (!sid || old.sid === sid) return old;
    const again = (old.more || []).find((m) => m.sid === sid);
    if (again) return { ...old, code: again.code };
    const code = await codeFor(secret, sid);
    if (code === old.code) return old;
    const t = Date.now();
    await codes.setJSON(`code:${code}`, { email, lang: pickLang(lang), t });
    const rec = { ...old, more: [...(old.more || []), { sid, code, t }] };
    await buyers.setJSON(key, rec);
    return { ...rec, code };
  }
  const code = await codeFor(secret, sid);
  const rec = { sid, program: ID, t: Date.now(), lang: pickLang(lang), code };
  await codes.setJSON(`code:${code}`, { email, lang: rec.lang, t: rec.t });
  await buyers.setJSON(key, rec);
  return rec;
}
// Where one person's saved progress lives in the "breakaway-state" store: a hash of who they are
// (the buyer's email in lower case, or `code:<GIFT CODE>`). Used by the saved-progress function
// and by the weekly emails.
export async function stateKey(who) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`breakaway-state:${who}`)));
  return `s:${[...d].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}
export async function ownsBreakaway(buyers, email) {
  if (!email) return false;
  return !!(await buyers.get(`buyer:${email}:${ID}`).catch(() => null));
}

// ---------- access email (Resend), in the buyer's language ----------
export const FROM = 'Elite Hockey Drills <access@elitehockeydrills.com>';
export function mailHtml(lang, link, code) {
  const t = T[pickLang(lang)];
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 14px;"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#0E0E13;border:1px solid #25252E;border-radius:16px;">
<tr><td style="padding:28px 32px 0;font-family:Arial,Helvetica,sans-serif;font-weight:900;letter-spacing:2px;font-size:30px;color:#ECEDEF;">BREAK<span style="color:#E2574C;">AWAY</span></td></tr>
<tr><td style="padding:16px 32px 0;"><h1 style="margin:0 0 12px;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.3;color:#ECEDEF;">${esc(t.mailH)}</h1>
<p style="margin:0 0 22px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#C8CCD3;">${esc(t.mailP)}</p></td></tr>
<tr><td align="center" style="padding:0 32px;"><a href="${link}" style="display:inline-block;background:#E8B777;color:#1A0F00;text-decoration:none;font-weight:700;font-size:16px;font-family:Arial,Helvetica,sans-serif;padding:15px 38px;border-radius:100px;">${esc(t.mailBtn)} &rarr;</a></td></tr>
<tr><td style="padding:16px 32px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#5A5F6B;">${esc(t.mailCopy)}<br><span style="color:#5DB4E5;word-break:break-all;">${link}</span></td></tr>
${code ? `<tr><td style="padding:18px 32px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#C8CCD3;">&#127873; ${esc(fill(t.mailGift, { code }))}</td></tr>` : ''}
<tr><td style="padding:20px 32px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#9398A2;">${esc(t.mailRestore)}</td></tr>
<tr><td style="padding:10px 32px 30px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#5A5F6B;">${esc(t.mailQuestions)} ${CONTACT}<br>&copy; Elite Hockey Drills</td></tr>
</table></td></tr></table></body></html>`;
}
export function mailText(lang, link, code) {
  const t = T[pickLang(lang)];
  return [t.mailH, '', t.mailP, '', link, '', code ? fill(t.mailGift, { code }) : '', t.mailRestore, t.mailQuestions, '', '— Elite Hockey Drills'].filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
}
export async function sendBreakawayEmail({ to, lang, link, code, fetchImpl = fetch, apiKey = process.env.RESEND_API_KEY }) {
  if (!apiKey || !to) return false;
  const t = T[pickLang(lang)];
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: CONTACT, subject: t.mailSubject, html: mailHtml(lang, link, code), text: mailText(lang, link, code) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text().catch(() => '')}`);
  return true;
}
export const programLink = (origin, lang, token) => `${origin}/breakaway/program?lang=${pickLang(lang)}&t=${token}`;

// ---------- small page shell for thanks / card / redeem ----------
// track: false leaves Google Analytics off the page (for a page whose address carries a personal link).
export function shell({ lang, title, body, gtagEvent = '', track = true }) {
  const display = lang === 'ru' ? "'Oswald'" : "'Bebas Neue'";
  const fonts = lang === 'ru' ? 'family=Oswald:wght@500;600&family=Inter+Tight:wght@400;600;700;800' : 'family=Bebas+Neue&family=Inter+Tight:wght@400;600;700;800';
  const ga = track ? `
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JH623WRMN8"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-JH623WRMN8');${gtagEvent}</script>` : '';
  return `<!doctype html><html lang="${lang}"><head>${ga}
<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" /><meta name="robots" content="noindex" />
<meta name="theme-color" content="#070708" /><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet" />
<style>
*{box-sizing:border-box;margin:0;padding:0}html{-webkit-text-size-adjust:100%}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:#070708;color:#ECEDEF;font-family:'Inter Tight',system-ui,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
.glow{position:fixed;inset:0;background:radial-gradient(60% 50% at 50% 0%,rgba(226,87,76,.16),transparent 70%);pointer-events:none}
.card{position:relative;max-width:500px;width:100%;background:#0E0E13;border:1px solid #25252E;border-radius:20px;padding:34px 26px;text-align:center}
.logo{font-family:${display},sans-serif;font-size:44px;line-height:1;letter-spacing:.02em}.logo span{color:#E2574C}
.k{margin-top:18px;font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#E8B777}
h1{font-family:${display},sans-serif;font-weight:500;font-size:52px;line-height:.95;margin:8px 0 12px}
p{color:#C8CCD3;font-size:15.5px;margin:0 0 14px}p.s{font-size:13px;color:#9398A2}
.btn{display:block;width:100%;padding:16px;border-radius:100px;background:#E8B777;color:#1A0F00;font-weight:800;font-size:16px;text-decoration:none;border:0;cursor:pointer;font-family:inherit;margin:6px 0 14px}
.btn.alt{background:transparent;color:#ECEDEF;border:1px solid #33333d}
.gift{margin-top:22px;padding-top:20px;border-top:1px solid #1B1B22;text-align:left}
.gift h2{font-size:16px;margin-bottom:6px}
.code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:24px;letter-spacing:.08em;color:#E8B777;text-align:center;background:#15151c;border:1px dashed #3a3a46;border-radius:12px;padding:12px;margin:10px 0}
input{width:100%;padding:14px;border-radius:12px;border:1px solid #33333d;background:#15151c;color:#ECEDEF;font:inherit;font-size:20px;text-align:center;letter-spacing:.08em;text-transform:uppercase;margin:6px 0 12px}
.err{background:rgba(226,87,76,.1);border:1px solid rgba(226,87,76,.35);color:#f0a8a1;border-radius:12px;padding:12px;font-size:14px;margin-bottom:12px}
a{color:#5DB4E5}
</style></head><body><div class="glow"></div><div class="card">${body}</div></body></html>`;
}
