// Two small BREAKAWAY gift pages:
//   GET  /breakaway/card?c=CODE&l=xx   printable gift card (white, cheap to print)
//   GET  /redeem-breakaway?l=xx[&c=CODE]  form to type the gift code
//   POST /redeem-breakaway             checks the code, sets the gift cookie, opens the program
import { getStore } from '@netlify/blobs';
import { makeToken } from '../lib/paywall.mjs';
import { T, pickLang, langFromHeader, esc, shell, normCode, codeIsGood, OWNER_CODE_SHA256 } from '../lib/breakaway.mjs';

export const config = { path: ['/breakaway/card', '/redeem-breakaway'] };
const YEAR = 60 * 60 * 24 * 365;
const html = (s, status = 200, extra = {}) => new Response(s, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', ...extra } });

function card(lang, code) {
  const t = T[lang];
  const display = lang === 'ru' ? "'Oswald'" : "'Bebas Neue'";
  const fonts = lang === 'ru' ? 'family=Oswald:wght@500;600&family=Inter+Tight:wght@400;600;800' : 'family=Bebas+Neue&family=Inter+Tight:wght@400;600;800';
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>BREAKAWAY — ${esc(t.cardSub)}</title><link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}body{background:#eee;font-family:'Inter Tight',Arial,sans-serif;color:#111;padding:20px}
.bar{text-align:center;margin-bottom:16px}.bar button{font:inherit;font-weight:800;padding:12px 22px;border-radius:100px;border:0;background:#111;color:#fff;cursor:pointer}
.card{max-width:560px;margin:0 auto;background:#fff;border:2px solid #111;border-radius:18px;padding:34px 32px;position:relative;overflow:hidden}
.card:before{content:"";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:#E2574C;opacity:.12}
.logo{font-family:${display},sans-serif;font-size:64px;line-height:.9;letter-spacing:.01em}.logo span{color:#E2574C}
.sub{margin-top:6px;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#8a6a2f}
.line{margin-top:18px;font-size:15px;line-height:1.5}
.fill{display:grid;grid-template-columns:auto 1fr;gap:14px 12px;margin-top:22px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.1em}
.fill i{border-bottom:1.5px solid #111;display:block;height:18px}
.how{margin-top:24px;font-size:14px}.code{margin-top:8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:30px;font-weight:800;letter-spacing:.1em;border:2px dashed #111;border-radius:12px;padding:12px;text-align:center}
.foot{margin-top:16px;font-size:11px;color:#666;text-align:center}
@media print{body{background:#fff;padding:0}.bar{display:none}.card{margin:12mm auto;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="bar"><button type="button" onclick="window.print()">${esc(t.thPrint)}</button></div>
<div class="card"><div class="logo">BREAK<span>AWAY</span></div><div class="sub">${esc(t.cardSub)}</div>
<p class="line">${esc(t.cardLine)}</p>
<div class="fill"><span>${esc(t.cardFor)}</span><i></i><span>${esc(t.cardFrom)}</span><i></i></div>
<p class="how">${esc(t.cardHow)}</p><div class="code">${esc(code)}</div>
<p class="foot">Elite Hockey Drills · elitehockeydrills.com</p></div>
</body></html>`;
}

function form(lang, code = '', err = '') {
  const t = T[lang];
  const body = `<div class="logo">BREAK<span>AWAY</span></div><h1 style="margin-top:18px">${esc(t.rH)}</h1><p>${esc(t.rLead)}</p>
${err ? `<div class="err">${esc(err)}</div>` : ''}
<form method="post" action="/redeem-breakaway"><input type="hidden" name="l" value="${lang}">
<label class="k" for="c">${esc(t.rCode)}</label><input id="c" name="c" value="${esc(code)}" placeholder="BRK-XXXX-XXXX" autocomplete="off" autocapitalize="characters" required>
<button class="btn" type="submit">${esc(t.rGo)}</button></form><p class="s">${esc(t.rHint)}</p>`;
  return shell({ lang, title: t.rTitle, body });
}

export function makeHandler({ env = process.env, codesStore = () => getStore({ name: 'breakaway-codes', consistency: 'strong' }), ownerSha = OWNER_CODE_SHA256 } = {}) {
  return async (req) => {
    const url = new URL(req.url);
    if (url.pathname === '/breakaway/card') {
      const lang = pickLang(url.searchParams.get('l') || langFromHeader(req));
      const code = normCode(url.searchParams.get('c'));
      if (!code) return html(form(lang), 400);
      return html(card(lang, code));
    }
    if (req.method !== 'POST') {
      const lang = pickLang(url.searchParams.get('l') || langFromHeader(req));
      return html(form(lang, normCode(url.searchParams.get('c'))));
    }
    let f;
    try { f = await req.formData(); } catch { f = new FormData(); }
    const lang = pickLang(f.get('l') || langFromHeader(req));
    const code = normCode(f.get('c'));
    if (!(await codeIsGood(codesStore(), code, ownerSha))) return html(form(lang, String(f.get('c') || ''), T[lang].rBad), 404);
    const token = await makeToken(env.COOKIE_SECRET, `code:${code}`, YEAR * 2);
    return new Response(null, {
      status: 303,
      headers: {
        Location: `${url.origin}/breakaway/program?lang=${lang}`,
        'Set-Cookie': `bk_gift=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${YEAR * 2}`,
      },
    });
  };
}

export default makeHandler();
