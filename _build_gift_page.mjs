// _build_gift_page.mjs — "give a year of the app" (2026-12-05).
// A parent or relative pays once on the website (Stripe), gets a gift code by email and a
// printable card; the player enters the code on /redeem and the year is switched on.
//
// Builds gift.html + redeem.html and cs|sv|de|fi|ru/gift.html + redeem.html.
// Served at /gift, /redeem, /<lang>/gift, /<lang>/redeem.
// ALL TEXTS AND THE PRICE live in netlify/lib/gift-texts.mjs (the payment and the emails
// read the same file). Change them there and run this script again.
//   node _build_gift_page.mjs            pages only
//   node _build_gift_page.mjs --links    pages + footer link on the six homepages + sitemap entry
// How the whole thing works: HockeyAPP/docs/GIFT.md.
import fs from 'node:fs';
import path from 'node:path';
import { T, LANGS, PRICE, CONTACT, giftPath, redeemPath } from './netlify/lib/gift-texts.mjs';

const NAMES = { en: 'English', cs: 'Čeština', sv: 'Svenska', de: 'Deutsch', fi: 'Suomi', ru: 'Русский' };
const appLink = (l, src) => (l === 'en' ? `/app?src=${src}` : `/${l}/app.html?src=${src}`);
const privacyLink = (l) => (l === 'en' ? '/privacy.html' : `/${l}/privacy.html`);
const homeLink = (l) => (l === 'en' ? '/' : `/${l}/`);
const shot = (name, l) => `/assets/app/${name}${['cs', 'sv', 'de', 'fi'].includes(l) ? `-${l}` : ''}.webp`;

const esc = (s) => String(s).replace(/&(?!(nbsp|amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);
const mailto = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const head = ({ lang, title, desc, h1, pathOf, builtNote }) => {
  const url = `https://elitehockeydrills.com${pathOf(lang)}`;
  const alternates = LANGS.map(l => `  <link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${pathOf(l)}" />`).join('\n');
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-JH623WRMN8"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-JH623WRMN8');
  </script>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#070708" />
<!-- Built by _build_gift_page.mjs — ${builtNote} -->
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(h1)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:image" content="https://elitehockeydrills.com/coach.jpg" />
<meta property="og:url" content="${url}" />
<link rel="canonical" href="${url}" />
${alternates}
  <link rel="alternate" hreflang="x-default" href="https://elitehockeydrills.com${pathOf('en')}" />
<style>
  :root { --bg:#070708; --card:#101015; --line:#23232c; --fg:#f2f5f9; --mut:#a6acb4; --gold:#eeb158; --ice:#4fc3f7; --bad:#ff8f8f; }
  * { box-sizing:border-box; }
  html { scroll-behavior:smooth; -webkit-text-size-adjust:100%; }
  html,body { margin:0; background:var(--bg); color:var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif; }
  main { max-width:680px; margin:0 auto; padding:36px 16px 48px; }
  .brand { font-size:13px; letter-spacing:.18em; text-transform:uppercase; color:var(--mut); text-decoration:none; }
  .kicker { display:block; margin-top:26px; font-size:12px; font-weight:700; letter-spacing:.2em; text-transform:uppercase; color:var(--gold); }
  h1 { font-size:32px; line-height:1.1; margin:10px 0 16px; font-weight:900; overflow-wrap:break-word; }
  .rule { width:96px; height:4px; background:var(--gold); margin:0 0 18px; }
  .lead { display:flex; gap:14px; align-items:flex-start; }
  .lead img { width:64px; height:64px; border-radius:50%; object-fit:cover; flex:none; border:1px solid var(--line); }
  p, li { color:var(--mut); font-size:16.5px; line-height:1.55; }
  p { margin:0 0 14px; }
  h2 { font-size:15px; letter-spacing:.14em; text-transform:uppercase; color:var(--fg); margin:38px 0 12px; }
  ul, ol { margin:0; padding-left:22px; }
  li { margin:0 0 10px; }
  li::marker { color:var(--gold); font-weight:700; }
  a { color:var(--ice); }
  form { margin:0; }
  .btn { display:block; width:100%; text-align:center; margin:22px 0 0; padding:16px 18px; border:0; border-radius:12px; background:var(--gold); color:#121212;
    font:inherit; font-size:17px; font-weight:800; text-decoration:none; letter-spacing:.02em; cursor:pointer; }
  .btn[disabled] { opacity:.6; cursor:default; }
  .btn.ghost { background:transparent; color:var(--fg); border:1px solid var(--line); font-weight:700; margin-top:12px; }
  .under { font-size:13.5px; line-height:1.5; margin:10px 0 0; }
  .shots { display:flex; gap:14px; justify-content:center; margin:30px 0 0; }
  .shots img { width:calc(50% - 7px); max-width:250px; height:auto; aspect-ratio:640/1380; object-fit:cover; object-position:top;
    border-radius:22px; border:1px solid var(--line); background:var(--card); }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px 16px; }
  .card.best { border-color:var(--gold); }
  .price { color:var(--fg); font-size:22px; font-weight:800; line-height:1.25; margin:0 0 6px; }
  .price b { color:var(--gold); font-size:34px; font-weight:900; white-space:nowrap; }
  .compare { font-size:15px; margin:0 0 6px; }
  label { display:block; color:var(--fg); font-size:14px; font-weight:700; margin:0 0 6px; }
  input { display:block; width:100%; background:#0b0b0f; color:var(--fg); border:1px solid var(--line); border-radius:10px;
    padding:13px 12px; font:inherit; font-size:16px; line-height:1.3; }
  input:focus { outline:2px solid var(--gold); outline-offset:1px; }
  #f-code { font-family:ui-monospace,Menlo,Consolas,"Courier New",monospace; font-size:19px; letter-spacing:.06em; text-transform:uppercase; }
  .field { margin:0 0 14px; }
  .hp { position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden; }
  .note { font-size:13.5px; line-height:1.5; margin:14px 0 0; }
  .msg { font-size:15px; margin:12px 0 0; color:var(--bad); }
  .msg a { color:var(--fg); }
  .done h3 { margin:0 0 8px; font-size:20px; color:var(--fg); }
  .done p { margin:0; color:var(--fg); overflow-wrap:anywhere; }
  .faq h3 { font-size:16.5px; color:var(--fg); margin:18px 0 4px; }
  .faq p { margin:0; }
  [hidden] { display:none !important; }
  footer { max-width:680px; margin:0 auto; padding:0 16px 40px; color:var(--mut); font-size:13.5px; line-height:1.8; }
  footer a { color:var(--mut); }
  footer [aria-current] { color:var(--fg); }
  @media (max-width:380px) { h1 { font-size:27px; } .price b { font-size:30px; } }
  @media (min-width:700px) { main { padding-top:56px; } h1 { font-size:42px; } .btn { max-width:380px; } .card .btn, form.wide .btn { max-width:none; } }
</style>
</head>`;
};

const footer = (lang, t, pathOf) => {
  const langLinks = LANGS.map(l => (l === lang
    ? `<span aria-current="page">${NAMES[l]}</span>`
    : `<a href="${pathOf(l)}" hreflang="${l}" lang="${l}">${NAMES[l]}</a>`)).join(' · ');
  return `<footer>
  <div>${esc(t.langs)}: ${langLinks}</div>
  <div>© Elite Hockey Drills</div>
</footer>`;
};

// One buy button. A form, not a link, so that nothing but a person's tap opens a payment page.
const buyForm = (lang, t, place) => `<form method="POST" action="/api/gift-checkout" data-buy="${place}">
    <input type="hidden" name="lang" value="${lang}" />
    <input type="hidden" name="src" value="gift" />
    <button class="btn" type="submit">${esc(fill(t.cta, { price: PRICE[lang].label }))}</button>
  </form>`;

function giftPage(lang) {
  const t = T[lang];
  const price = PRICE[lang].label;
  return `${head({ lang, title: t.title, desc: t.desc, h1: t.h1, pathOf: giftPath, builtNote: 'texts and price: netlify/lib/gift-texts.mjs, not this file.' })}
<body>
<main>
  <a class="brand" href="${homeLink(lang)}">Elite Hockey Drills · Coach David Ciboch</a>
  <span class="kicker">${esc(t.kicker)}</span>
  <h1>${esc(t.h1)}</h1>
  <div class="rule"></div>
  <div class="lead">
    <img src="/coach-face.jpg" alt="Coach David Ciboch" width="64" height="64" />
    <p>${esc(t.lead)}</p>
  </div>
  <p class="msg" id="pay-failed" role="alert" hidden>${fill(esc(t.payErr), { email: mailto })}</p>
  ${buyForm(lang, t, 'top')}
  <p class="under">${esc(t.under)}</p>

  <div class="shots">
    <img src="${shot('app-program', lang)}" alt="${esc(t.shotProgram)}" width="640" height="1380" />
    <img src="${shot('app-training', lang)}" alt="${esc(t.shotTraining)}" width="640" height="1380" />
  </div>

  <h2>${esc(t.getsH)}</h2>
  <ul>
${t.gets.map(s => `    <li>${esc(s)}</li>`).join('\n')}
  </ul>

  <h2>${esc(t.howH)}</h2>
  <ol>
${t.how.map(s => `    <li>${esc(s)}</li>`).join('\n')}
  </ol>

  <h2 id="buy">${esc(t.priceH)}</h2>
  <div class="card best">
    <p class="price">${fill(esc(t.priceLine), { price: `<b>${esc(price)}</b>` })}</p>
    <p class="compare">${esc(t.priceNote)}</p>
    ${buyForm(lang, t, 'price')}
    <p class="note">${esc(t.qty)}</p>
  </div>

  <h2>${esc(t.faqH)}</h2>
  <div class="faq">
${t.faq.map(([q, a]) => `    <h3>${esc(q)}</h3>\n    <p>${esc(a)}</p>`).join('\n')}
  </div>

  <h2>${esc(t.haveCode)}</h2>
  <a class="btn ghost" href="${redeemPath(lang)}" data-ev="gift_to_redeem">${esc(t.haveCodeLink)}</a>

  <h2>${esc(t.contactH)}</h2>
  <p>${fill(esc(t.contact), { email: mailto })}</p>
</main>
${footer(lang, t, giftPath)}
<script>
(function () {
  var lang = ${js(lang)};
  var ev = function (name, extra) { try { var p = { page_lang: lang }; for (var k in (extra || {})) p[k] = extra[k]; gtag('event', name, p); } catch (e) {} };
  var q = new URLSearchParams(location.search);
  var src = (q.get('src') || 'gift').replace(/[^\\w-]/g, '').slice(0, 40) || 'gift';
  ev('gift_page_view', { link_source: src });
  if (q.get('pay') === 'failed') { document.getElementById('pay-failed').hidden = false; ev('gift_pay_failed'); }
  document.querySelectorAll('form[data-buy]').forEach(function (f) {
    f.querySelector('[name=src]').value = src;
    f.addEventListener('submit', function () {
      ev('gift_buy_click', { place: f.getAttribute('data-buy'), link_source: src });
      var b = f.querySelector('button'); setTimeout(function () { b.disabled = true; }, 0);
    });
  });
  // Coming back with the browser's Back button: the button must work again.
  window.addEventListener('pageshow', function () { document.querySelectorAll('form[data-buy] button').forEach(function (b) { b.disabled = false; }); });
  document.querySelectorAll('[data-ev]').forEach(function (a) { a.addEventListener('click', function () { ev(a.getAttribute('data-ev')); }); });
})();
</script>
</body>
</html>
`;
}

function redeemPage(lang) {
  const t = T[lang];
  const cfg = {
    lang, ok: t.ok,
    errCode: t.errCode, errEmail: t.errEmail, errMany: t.errMany,
    errUnknown: fill(esc(t.errUnknown), { email: mailto }), errUsed: fill(esc(t.errUsed), { email: mailto }), err: fill(esc(t.err), { email: mailto }),
  };
  return `${head({ lang, title: t.rTitle, desc: t.rDesc, h1: t.rH1, pathOf: redeemPath, builtNote: 'texts: netlify/lib/gift-texts.mjs, not this file.' })}
<body>
<main>
  <a class="brand" href="${homeLink(lang)}">Elite Hockey Drills · Coach David Ciboch</a>
  <span class="kicker">${esc(t.rKicker)}</span>
  <h1>${esc(t.rH1)}</h1>
  <div class="rule"></div>
  <p>${esc(t.rLead)}</p>
  <ol>
${t.rSteps.map(s => `    <li>${esc(s)}</li>`).join('\n')}
  </ol>
  <a class="btn ghost" href="${appLink(lang, 'gift_redeem')}" data-ev="redeem_get_app">${esc(t.getApp)}</a>

  <h2 id="code-form">${esc(t.fCode)}</h2>
  <div class="card" id="form-card">
    <form id="redeem" class="wide" novalidate>
      <div class="field"><label for="f-code">${esc(t.fCode)}</label><input id="f-code" name="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="EHD-XXXX-XXXX" required /></div>
      <div class="field"><label for="f-email">${esc(t.fEmail)}</label><input id="f-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" required /></div>
      <div class="hp" aria-hidden="true"><label for="f-website">Website</label><input id="f-website" name="website" type="text" tabindex="-1" autocomplete="off" /></div>
      <button class="btn" type="submit" id="send">${esc(t.send)}</button>
      <p class="msg" id="form-msg" role="alert" hidden></p>
      <p class="note">${esc(t.rNote)} <a href="${privacyLink(lang)}">${esc(t.privacyLink)}</a></p>
    </form>
  </div>
  <div class="card best done" id="form-done" role="status" hidden>
    <h3>${esc(t.okH)}</h3>
    <p id="done-text"></p>
  </div>

  <h2>${esc(t.contactH)}</h2>
  <p>${fill(esc(t.contact), { email: mailto })}</p>
</main>
${footer(lang, t, redeemPath)}
<script>
(function () {
  var C = ${js(cfg)};
  var ev = function (name, extra) { try { var p = { page_lang: C.lang }; for (var k in (extra || {})) p[k] = extra[k]; gtag('event', name, p); } catch (e) {} };
  var $ = function (id) { return document.getElementById(id); };
  ev('redeem_page_view');
  var pre = new URLSearchParams(location.search).get('c');
  if (pre) $('f-code').value = pre.replace(/[^A-Za-z0-9-]/g, '').slice(0, 20).toUpperCase();
  document.querySelectorAll('[data-ev]').forEach(function (a) { a.addEventListener('click', function () { ev(a.getAttribute('data-ev')); }); });

  var form = $('redeem'), msg = $('form-msg'), send = $('send');
  // text = plain words; html = one of the fixed texts above that holds the contact link.
  function say(o, field) { if (o.html) msg.innerHTML = o.html; else msg.textContent = o.text; msg.hidden = false; if (field) field.focus(); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = { code: $('f-code').value.trim(), email: $('f-email').value.trim(), website: $('f-website').value, lang: C.lang };
    if (d.code.replace(/[^A-Za-z0-9]/g, '').length < 8) return say({ text: C.errCode }, $('f-code'));
    if (!/^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(d.email)) return say({ text: C.errEmail }, $('f-email'));
    msg.hidden = true; send.disabled = true;
    fetch('/api/gift-redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, error: j.error }; }); })
      .then(function (r) {
        if (r.ok) {
          ev('redeem_sent');
          $('done-text').textContent = C.ok.replace('{email}', d.email);
          $('form-card').hidden = true; $('form-done').hidden = false;
          $('code-form').scrollIntoView({ block: 'start' });
          return;
        }
        send.disabled = false; ev('redeem_failed', { reason: r.error || 'unknown' });
        if (r.error === 'invalid_code') return say({ text: C.errCode }, $('f-code'));
        if (r.error === 'invalid_email') return say({ text: C.errEmail }, $('f-email'));
        if (r.error === 'unknown_code') return say({ html: C.errUnknown }, $('f-code'));
        if (r.error === 'already_used') return say({ html: C.errUsed });
        if (r.error === 'rate_limited') return say({ text: C.errMany });
        say({ html: C.err });
      })
      .catch(function () { send.disabled = false; say({ html: C.err }); ev('redeem_failed', { reason: 'network' }); });
  });
})();
</script>
</body>
</html>
`;
}

for (const lang of LANGS) {
  for (const [name, make] of [['gift.html', giftPage], ['redeem.html', redeemPage]]) {
    const file = lang === 'en' ? name : path.join(lang, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, make(lang));
    console.log('wrote', file);
  }
}

// ── --links: a footer link on each homepage and one sitemap entry ────────────
// Adds lines only, once (marker data-place="footer_gift" / the /gift loc).
if (process.argv.includes('--links')) {
  for (const lang of LANGS) {
    const file = lang === 'en' ? 'index.html' : path.join(lang, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('data-place="footer_gift"')) { console.log('footer link already in', file); continue; }
    // The footer's "Hockey Training App" row: the gift link goes right after it.
    const re = /^([ \t]*)<li><a href="[^"]*hockey-training-app\.html">[^<]*<\/a><\/li>(\r?\n)/m;
    const m = html.match(re);
    if (!m) { console.error('NO footer row found in', file); process.exitCode = 1; continue; }
    const row = `${m[1]}<li><a href="${giftPath(lang)}?src=footer" data-place="footer_gift">${esc(T[lang].footerLink)}</a></li>${m[2]}`;
    let out = html.replace(re, (all) => all + row);
    // First line of the phone menu, in gold.
    const menuAt = /(<div class="mobile-menu" id="mobileMenu">\r?\n)([ \t]*)/;
    if (!menuAt.test(out)) { console.error('NO phone menu found in', file); process.exitCode = 1; }
    else out = out.replace(menuAt, (all, open, ind) => `${open}${ind}<a href="${giftPath(lang)}?src=menu" data-place="menu_gift" style="color:var(--gold)">${esc(T[lang].menuLink)}</a>\n${ind}`);
    // One line under the prices: "A present for a hockey player? Give a year of the app as a gift".
    const priceAt = /([ \t]*)<div class="qr-row reveal">/;
    if (!priceAt.test(out)) { console.error('NO pricing row found in', file); process.exitCode = 1; }
    else out = out.replace(priceAt, (all, ind) => `${ind}<p data-place="pricing_gift" style="text-align:center;margin:26px 0 0;font-size:15.5px;line-height:1.5;color:var(--ink-2)">${esc(T[lang].priceAsk)} <a href="${giftPath(lang)}?src=pricing" style="color:var(--gold);font-weight:600;text-decoration:underline;text-underline-offset:3px">${esc(T[lang].priceAskLink)}</a></p>\n${all}`);
    fs.writeFileSync(file, out);
    console.log('footer, menu and pricing links added to', file);
  }
  const sm = fs.readFileSync('sitemap.xml', 'utf8');
  if (sm.includes('<loc>https://elitehockeydrills.com/gift</loc>')) {
    console.log('sitemap already lists /gift');
  } else {
    const nl = sm.includes('\r\n') ? '\r\n' : '\n';
    const today = new Date().toISOString().slice(0, 10);
    const alts = [...LANGS.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${giftPath(l)}"/>`),
      '    <xhtml:link rel="alternate" hreflang="x-default" href="https://elitehockeydrills.com/gift"/>'].join(nl);
    const block = LANGS.map(l => `  <url><loc>https://elitehockeydrills.com${giftPath(l)}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority>${nl}${alts}${nl}  </url>`).join(nl);
    if (!sm.includes('</urlset>')) { console.error('sitemap.xml has no </urlset>'); process.exitCode = 1; }
    else { fs.writeFileSync('sitemap.xml', sm.replace('</urlset>', `${block}${nl}</urlset>`)); console.log('sitemap: /gift added in six languages'); }
  }
}
