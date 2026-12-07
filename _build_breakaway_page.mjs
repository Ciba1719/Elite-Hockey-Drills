// _build_breakaway_page.mjs — BREAKAWAY sales page (Dec 2026), six languages.
// Builds breakaway.html and cs|sv|de|fi|ru/breakaway.html (served at /breakaway, /<lang>/breakaway).
// ALL TEXTS live in netlify/lib/breakaway-i18n/<lang>.mjs and THE PRICE in netlify/lib/breakaway.mjs
// (the payment, the thanks page and the email read the same files). Change them there, run this again.
//   node _build_breakaway_page.mjs           all six (refuses a language that is not translated yet)
//   node _build_breakaway_page.mjs en        only English
//   node _build_breakaway_page.mjs --links   also: hero link + menu link + footer link on the six homepages, sitemap
// Pictures (phone screenshots, Stripe and share images): node _breakaway/shots.mjs (private folder).
import fs from 'node:fs';
import { T, LANGS, PRICE, XMAS_END, salesPath } from './netlify/lib/breakaway.mjs';

const NAMES = { en: 'English', cs: 'Čeština', sv: 'Svenska', de: 'Deutsch', fi: 'Suomi', ru: 'Русский' };
const homeLink = (l) => (l === 'en' ? '/' : `/${l}/`);
const appLink = (l) => (l === 'en' ? '/app?src=breakaway' : `/${l}/app.html?src=breakaway`);
const esc = (s) => String(s).replace(/&(?!(nbsp|amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

function page(lang) {
  const t = T[lang];
  if (t.__placeholder) throw new Error(`${lang}: texts not translated yet (netlify/lib/breakaway-i18n/${lang}.mjs)`);
  const p = PRICE[lang];
  const url = `https://elitehockeydrills.com${salesPath(lang)}`;
  const display = lang === 'ru' ? "'Oswald'" : "'Bebas Neue'";
  const fonts = lang === 'ru' ? 'family=Oswald:wght@500;600;700&family=Inter+Tight:wght@400;500;600;700;800' : 'family=Bebas+Neue&family=Inter+Tight:wght@400;500;600;700;800';
  const phone = `/assets/breakaway/phone-${lang}.webp`;
  const phone2 = `/assets/breakaway/shift-${lang}.webp`;
  const buy = (place, cls = 'btn') => `<a class="${cls}" data-buy="${place}" href="/api/breakaway-checkout?lang=${lang}&amp;src=site"><span data-cta>${esc(fill(t.cta, { price: p.xl }))}</span></a>`;
  const priceNotes = `<p class="pnote" data-xmas>${esc(fill(t.priceUnder, { regular: p.rl }))}</p><p class="pnote">${esc(t.priceAfter)}</p><p class="count" data-count hidden></p>`;
  const alternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${salesPath(l)}" />`).join('\n');
  const langNav = LANGS.map((l) => (l === lang ? `<span aria-current="page">${NAMES[l]}</span>` : `<a href="${salesPath(l)}" hreflang="${l}" lang="${l}">${NAMES[l]}</a>`)).join(' · ');
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JH623WRMN8"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-JH623WRMN8');</script>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#070708" />
<!-- Built by _build_breakaway_page.mjs. Texts: netlify/lib/breakaway-i18n/${lang}.mjs -->
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}" />
<meta property="og:type" content="product" />
<meta property="og:title" content="${esc(`${t.h1a} ${t.h1b}`)}" />
<meta property="og:description" content="${esc(t.desc)}" />
<meta property="og:image" content="https://elitehockeydrills.com/assets/breakaway/og-${lang}.jpg" />
<meta property="og:url" content="${url}" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="canonical" href="${url}" />
${alternates}
<link rel="alternate" hreflang="x-default" href="https://elitehockeydrills.com/breakaway" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet" />
<link rel="preload" as="image" href="${phone}" />
<style>
:root{--bg:#070708;--card:#0E0E13;--line:#22222b;--fg:#ECEDEF;--mut:#9DA2AC;--dim:#5A5F6B;--gold:#E8B777;--ice:#5DB4E5;--red:#E2574C;--disp:${display},'Arial Narrow',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{background:var(--bg);color:var(--fg);font-family:'Inter Tight',system-ui,-apple-system,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:var(--ice)}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 20px;font-size:12px;letter-spacing:.18em;text-transform:uppercase}
.top a{color:var(--dim);text-decoration:none}
.hero{position:relative;padding:18px 0 56px;overflow:hidden}
.hero:before{content:"";position:absolute;left:50%;top:-180px;width:1400px;height:900px;transform:translateX(-50%);background:radial-gradient(38% 40% at 30% 40%,rgba(226,87,76,.22),transparent 70%),radial-gradient(30% 35% at 78% 30%,rgba(93,180,229,.13),transparent 70%);pointer-events:none}
.hgrid{position:relative;display:grid;gap:34px;align-items:center}
.kicker{font-size:12px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--gold)}
.logo{font-family:var(--disp);font-weight:600;font-size:clamp(60px,15vw,132px);line-height:.85;letter-spacing:.01em;margin-top:14px}
.logo span{color:var(--red)}
h1{font-family:var(--disp);font-weight:500;font-size:clamp(34px,7.4vw,60px);line-height:.98;letter-spacing:.01em;margin-top:18px}
h1 span{display:block;color:var(--red)}
.lead{margin-top:18px;font-size:17.5px;color:#C8CCD3;max-width:56ch}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:460px;margin-top:24px;padding:19px 24px;border-radius:100px;background:var(--gold);color:#1A0F00;font-weight:800;font-size:17px;text-decoration:none;letter-spacing:.01em;box-shadow:0 18px 40px -16px rgba(232,183,119,.55);transition:transform .15s}
.btn:hover{transform:translateY(-2px)}
.pnote{margin-top:10px;font-size:13.5px;color:var(--mut)}
.count{margin-top:10px;display:inline-block;font-size:12.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--red);border:1px solid rgba(226,87,76,.4);border-radius:100px;padding:6px 12px}
.giftline{margin-top:14px;font-size:14px;color:var(--gold)}
.giftline a{color:var(--gold)}
.payfail{margin-top:16px;padding:12px 14px;border-radius:12px;background:rgba(226,87,76,.1);border:1px solid rgba(226,87,76,.35);color:#f0a8a1;font-size:14px}
.phone{justify-self:center;width:min(300px,78vw);border-radius:38px;padding:10px;background:linear-gradient(160deg,#2a2a33,#0c0c10);box-shadow:0 40px 80px -30px rgba(0,0,0,.9),0 0 0 1px #2c2c36;transform:rotate(2deg)}
.phone img{display:block;width:100%;border-radius:30px}
section{padding:64px 0;border-top:1px solid var(--line)}
h2{font-family:var(--disp);font-weight:500;font-size:clamp(38px,8vw,64px);line-height:.95;letter-spacing:.01em}
h2 em{font-style:normal;color:var(--red)}
.sub{margin-top:14px;font-size:17px;color:#C8CCD3;max-width:60ch}
.tests{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:22px}
.tests div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;font-weight:700;font-size:15px}
.tests div b{display:block;font-family:var(--disp);font-weight:500;font-size:30px;color:var(--gold);line-height:1;margin-bottom:6px}
.gap p{margin-top:16px;font-size:19px;color:#C8CCD3;max-width:62ch}
.gap p:last-child{color:var(--fg);font-weight:800}
.phases{display:grid;gap:12px;margin-top:26px}
.ph{position:relative;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px;overflow:hidden}
.ph:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--red)}
.ph:nth-child(2):before{background:var(--gold)}.ph:nth-child(3):before{background:var(--ice)}
.ph .w{font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}
.ph .n{font-family:var(--disp);font-weight:500;font-size:38px;line-height:1;margin-top:6px}
.ph p{margin-top:10px;color:#C8CCD3;font-size:15.5px}
.gets{display:grid;gap:34px;align-items:center;margin-top:26px}
.gets ul{list-style:none;display:grid;gap:12px}
.gets li{display:flex;gap:12px;font-size:16.5px;color:#D5D8DE}
.gets li:before{content:"✓";flex:none;width:26px;height:26px;border-radius:50%;background:rgba(232,183,119,.12);color:var(--gold);font-weight:800;display:flex;align-items:center;justify-content:center;font-size:14px}
.insidecap{margin-top:12px;font-size:14px;color:var(--mut);text-align:center;max-width:300px;justify-self:center}
.not p{margin-top:14px;font-size:19px;color:#C8CCD3;padding-left:18px;border-left:3px solid var(--red);max-width:60ch}
.giftbox{display:grid;gap:20px;align-items:center;background:linear-gradient(135deg,rgba(232,183,119,.12),rgba(14,14,19,.7) 60%);border:1px solid rgba(232,183,119,.3);border-radius:22px;padding:28px}
.giftcard{background:#fff;color:#111;border-radius:14px;padding:18px 20px;transform:rotate(-2deg);box-shadow:0 20px 40px -20px rgba(0,0,0,.8);max-width:320px}
.giftcard b{display:block;font-family:var(--disp);font-size:42px;line-height:.9}.giftcard b span{color:var(--red)}
.giftcard i{display:block;margin-top:12px;font-style:normal;font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:800;font-size:18px;letter-spacing:.1em;border:2px dashed #111;border-radius:8px;padding:8px;text-align:center}
.coach{display:grid;gap:22px;align-items:center;grid-template-columns:96px 1fr}
.coach img{width:96px;height:96px;border-radius:50%;object-fit:cover;border:1px solid var(--line)}
.coach p{color:#C8CCD3;font-size:16px}
.faq{margin-top:20px;display:grid;gap:10px}
.faq details{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
.faq summary{cursor:pointer;font-weight:800;font-size:16px;list-style:none;display:flex;justify-content:space-between;gap:12px}
.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:"+";color:var(--gold)}
.faq details[open] summary:after{content:"−"}
.faq p{margin-top:10px;color:#C8CCD3;font-size:15px}
.final{text-align:center}.final .btn{margin-left:auto;margin-right:auto}
.final .pnote,.final .count{margin-left:auto;margin-right:auto}
footer{padding:30px 0 110px;border-top:1px solid var(--line);font-size:13px;color:var(--dim);display:grid;gap:8px;text-align:center}
footer a{color:var(--mut)}footer [aria-current]{color:var(--gold)}
.bar{position:fixed;left:0;right:0;bottom:0;z-index:30;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(7,7,8,.94);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid var(--line);transform:translateY(110%);transition:transform .25s}
.bar.on{transform:none}.bar .btn{margin:0 auto;display:flex;padding:15px 20px;font-size:16px}
@media(max-width:420px){.count{letter-spacing:.05em;font-size:11.5px;padding:6px 10px}}
@media(min-width:860px){
  .hgrid{grid-template-columns:1.15fr .85fr}.phone{width:320px}
  .tests{grid-template-columns:repeat(4,1fr)}
  .phases{grid-template-columns:repeat(3,1fr)}
  .gets{grid-template-columns:1.1fr .9fr}
  .giftbox{grid-template-columns:1.3fr .7fr;padding:40px}
  .bar{display:none}
  footer{padding-bottom:40px}
}
</style>
</head>
<body>
<header class="wrap top"><a href="${homeLink(lang)}">Elite Hockey Drills</a><a href="#lang" aria-label="${esc(t.langs)}">🌐 ${lang.toUpperCase()}</a></header>
<main>
<div class="hero"><div class="wrap hgrid">
  <div>
    <div class="kicker">${esc(t.kicker)}</div>
    <div class="logo" aria-hidden="true">BREAK<span>AWAY</span></div>
    <h1>${esc(t.h1a)} <span>${esc(t.h1b)}</span></h1>
    <p class="lead">${esc(t.lead)}</p>
    <div class="payfail" id="payfail" hidden>${esc(t.payErr)}</div>
    ${buy('hero')}
    ${priceNotes}
    <p class="giftline">🎁 <a href="#gift">${esc(t.giftLine)}</a></p>
  </div>
  <figure class="phone"><img src="${phone}" width="390" height="844" alt="${esc(t.insideAlt)}" /></figure>
</div></div>

<section><div class="wrap">
  <h2>${esc(t.proofH)}</h2>
  <p class="sub">${esc(t.proofP)}</p>
  <div class="tests">${t.tests.map((x, i) => `<div><b>0${i + 1}</b>${esc(x)}</div>`).join('')}</div>
</div></section>

<section class="gap"><div class="wrap">
  <h2>${esc(t.gapH)}</h2>
  ${t.gap.map((x) => `<p>${esc(x)}</p>`).join('')}
</div></section>

<section><div class="wrap">
  <h2>${esc(t.weeksH)}</h2>
  <div class="phases">${t.phases.map((x) => `<div class="ph"><div class="w">${esc(x.w)}</div><div class="n">${esc(x.n)}</div><p>${esc(x.d)}</p></div>`).join('')}</div>
</div></section>

<section><div class="wrap gets">
  <div><h2>${esc(t.getsH)}</h2><ul style="margin-top:22px">${t.gets.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${buy('gets')}</div>
  <div style="display:grid"><figure class="phone" style="transform:rotate(-2deg)"><img src="${phone2}" width="390" height="844" loading="lazy" alt="${esc(t.insideAlt)}" /></figure><p class="insidecap"><b>${esc(t.insideH)}.</b> ${esc(t.insideP)}</p></div>
</div></section>

<section class="not"><div class="wrap">
  <h2>${esc(t.notH)}</h2>
  ${t.not.map((x) => `<p>${esc(x)}</p>`).join('')}
</div></section>

<section id="gift"><div class="wrap"><div class="giftbox">
  <div><h2>🎁 ${esc(t.giftH)}</h2><p class="sub">${esc(t.giftP)}</p>${buy('gift')}</div>
  <div class="giftcard" aria-hidden="true"><b>BREAK<span>AWAY</span></b><small>${esc(t.cardSub)}</small><i>BRK-····-····</i></div>
</div></div></section>

<section><div class="wrap">
  <h2 style="font-size:clamp(30px,6vw,44px)">${esc(t.coachH)}</h2>
  <div class="coach" style="margin-top:18px"><img src="/coach.jpg" width="96" height="96" alt="Coach David Ciboch" loading="lazy" /><p>${esc(t.coachP)}</p></div>
</div></section>

<section><div class="wrap">
  <h2>${esc(t.faqH)}</h2>
  <div class="faq">${t.faq.map((x) => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}</div>
  <p class="pnote" style="margin-top:16px"><a href="${appLink(lang)}">Elite Hockey Drills app →</a></p>
</div></section>

<section class="final"><div class="wrap">
  <h2>${esc(t.finalH)}</h2>
  ${buy('final')}
  ${priceNotes}
  <p class="pnote">🔒 ${esc(t.secure)}</p>
</div></section>
</main>
<footer class="wrap" id="lang">
  <div>${esc(t.langs)}: ${langNav}</div>
  <div><a href="${homeLink(lang)}">elitehockeydrills.com</a> · <a href="mailto:elitehockeydrills@gmail.com">elitehockeydrills@gmail.com</a> · <a href="/terms.html">Terms</a> · <a href="${lang === 'en' ? '/privacy.html' : `/${lang}/privacy.html`}">Privacy</a></div>
  <div>© Elite Hockey Drills</div>
</footer>
<div class="bar" id="bar">${buy('bar')}</div>
<script>
(function(){
  var L=${js(lang)}, END=${XMAS_END}, P=${js({ x: p.xl, r: p.rl })}, CTA=${js(t.cta)}, CD=${js(t.countdown)}, CDL=${js(t.countdownLast)};
  var ev=function(n,x){try{var o={page_lang:L};for(var k in(x||{}))o[k]=x[k];gtag('event',n,o);}catch(e){}};
  var q=new URLSearchParams(location.search);
  var src=(q.get('src')||(document.referrer.indexOf('instagram')>-1?'ig':'site')).replace(/[^\\w-]/g,'').slice(0,40)||'site';
  var now=Date.now(), xmas=now<END, price=xmas?P.x:P.r;
  document.querySelectorAll('[data-cta]').forEach(function(s){s.textContent=CTA.replace('{price}',price);});
  if(!xmas)document.querySelectorAll('[data-xmas]').forEach(function(e){e.hidden=true;});
  else{var d=Math.ceil((END-now)/864e5);document.querySelectorAll('[data-count]').forEach(function(e){e.textContent=d<=1?CDL:CD.replace('{days}',d);e.hidden=false;});}
  if(q.get('pay')==='failed'){document.getElementById('payfail').hidden=false;ev('breakaway_pay_failed',{link_source:src});}
  ev('view_item',{currency:${js(p.cur.toUpperCase())},value:parseFloat(price.replace(/[^0-9,.]/g,'').replace(/\\s/g,'').replace(',','.'))||0,items:[{item_id:'breakaway',item_name:'BREAKAWAY'}],link_source:src});
  ev('breakaway_page_view',{link_source:src});
  document.querySelectorAll('[data-buy]').forEach(function(a){
    a.href='/api/breakaway-checkout?lang='+L+'&src='+encodeURIComponent(src);
    a.addEventListener('click',function(){ev('begin_checkout',{currency:${js(p.cur.toUpperCase())},items:[{item_id:'breakaway',item_name:'BREAKAWAY'}],link_source:src});ev('breakaway_buy_click',{place:a.getAttribute('data-buy'),link_source:src});});
  });
  var bar=document.getElementById('bar'),hero=document.querySelector('.hero .btn');
  if('IntersectionObserver' in window&&hero){new IntersectionObserver(function(e){bar.classList.toggle('on',!e[0].isIntersecting&&e[0].boundingClientRect.top<0);}).observe(hero);}
})();
</script>
</body>
</html>`;
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (process.argv.includes('--links')) links();
if (process.argv.includes('--band')) { band(); process.exit(); }
for (const l of only.length ? only : LANGS) {
  const html = page(l);
  const out = l === 'en' ? 'breakaway.html' : `${l}/breakaway.html`;
  fs.writeFileSync(out, html);
  console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`);
}

// ── --band: a big BREAKAWAY section right under the homepage hero + a card at the top of the
// Programs section (#tiers), six homepages. Replaces itself between the BK-BAND / BK-CARD markers,
// so running it again updates it. Only texts that are already translated (breakaway-i18n). After
// XMAS_END a tiny script shows the regular price and hides the "Christmas price" line.
function band() {
  for (const lang of LANGS) {
    const file = lang === 'en' ? 'index.html' : `${lang}/index.html`;
    let html = fs.readFileSync(file, 'utf8');
    const t = T[lang];
    const p = PRICE[lang];
    const sp = salesPath(lang);
    const nl = html.includes('\r\n') ? '\r\n' : '\n';
    const buyHref = `/api/breakaway-checkout?lang=${lang}&amp;src=home_band`;
    const swap = `<script>(function(){if(Date.now()<${XMAS_END})return;var r=${js(fill(t.cta, { price: p.rl }))};document.querySelectorAll('[data-bk-cta]').forEach(function(e){e.textContent=r;});document.querySelectorAll('[data-bk-p]').forEach(function(e){e.textContent=${js(p.rl)};});document.querySelectorAll('[data-bk-xmas]').forEach(function(e){e.hidden=true;});})();</script>`;
    const bandHtml = [
      '<!-- BK-BAND start: BREAKAWAY section, built by _build_breakaway_page.mjs --band -->',
      '<section class="bk-band" id="breakaway">',
      '<style>',
      '.bk-band{position:relative;padding:64px 0;background:radial-gradient(90% 130% at 0% 0%,rgba(226,87,76,.26),transparent 60%),radial-gradient(60% 90% at 100% 100%,rgba(232,183,119,.10),transparent 60%),#0A0A0E;border-top:1px solid rgba(226,87,76,.4);border-bottom:1px solid rgba(226,87,76,.4);overflow:hidden}',
      '.bk-grid{display:grid;grid-template-columns:1.2fr .8fr;gap:48px;align-items:center}',
      '.bk-kick{font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#E8B777;margin-bottom:10px}',
      ".bk-word{font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;font-size:clamp(68px,12vw,140px);line-height:.84;letter-spacing:.01em;color:#fff}",
      '.bk-word span{color:#E2574C}',
      '.bk-h{margin-top:16px;font-size:clamp(28px,4vw,46px);color:#fff}',
      '.bk-h b{display:block;color:#E2574C;font-weight:400}',
      '.bk-price{margin-top:16px;color:#CFD2D8;font-size:16px;max-width:52ch}',
      '.bk-ctas{display:flex;flex-wrap:wrap;gap:14px 22px;align-items:center;margin-top:24px}',
      '.bk-buy{display:inline-flex;align-items:center;gap:10px;padding:17px 26px;border-radius:999px;background:#E2574C;color:#fff;font-weight:800;font-size:17px;text-decoration:none;box-shadow:0 12px 34px rgba(226,87,76,.38);transition:filter .2s,transform .2s}',
      '.bk-buy:hover{filter:brightness(1.08);transform:translateY(-1px)}',
      '.bk-more{color:#fff;font-weight:600;text-decoration:none;border-bottom:1px solid rgba(255,255,255,.4);padding-bottom:2px}',
      '.bk-gift{margin-top:16px;font-size:14px;color:#9DA2AC}',
      '.bk-shot{justify-self:center;display:block;width:min(290px,78vw);height:460px;border-radius:34px;overflow:hidden;border:6px solid #1c1c22;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.08)}',
      '.bk-shot img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}',
      '@media(max-width:860px){.bk-band{padding:48px 0}.bk-grid{grid-template-columns:1fr;gap:32px}.bk-shot{height:400px}}',
      '.bk-card{display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center;margin-bottom:18px;padding:22px 24px;border-radius:20px;background:radial-gradient(80% 140% at 0% 0%,rgba(226,87,76,.22),transparent 60%),#0E0E13;border:1px solid rgba(226,87,76,.5);color:#fff;text-decoration:none;transition:border-color .2s,transform .2s}',
      '.bk-card:hover{border-color:#E2574C;transform:translateY(-1px)}',
      '.bk-card .bk-word{font-size:clamp(44px,7vw,64px)}',
      '.bk-card .pr{text-align:right}.bk-card .pr b{display:block;font-size:28px;font-weight:800;color:#fff}.bk-card .pr small{display:block;font-size:12px;color:#9DA2AC;max-width:22ch}',
      '@media(max-width:560px){.bk-card{grid-template-columns:1fr}.bk-card .pr{text-align:left}}',
      '</style>',
      '<div class="wrap"><div class="bk-grid">',
      '<div>',
      `<div class="bk-kick">🎄 ${esc(t.kicker)}</div>`,
      '<div class="bk-word" aria-hidden="true">BREAK<span>AWAY</span></div>',
      `<h2 class="display bk-h">${esc(t.h1a)}<b>${esc(t.h1b)}</b></h2>`,
      `<p class="bk-price" data-bk-xmas>${esc(fill(t.priceUnder, { regular: p.rl }))}</p>`,
      `<div class="bk-ctas"><a class="bk-buy" href="${buyHref}" data-place="home_band_buy"><span data-bk-cta>${esc(fill(t.cta, { price: p.xl }))}</span> <span aria-hidden="true">&rarr;</span></a><a class="bk-more" href="${sp}?src=home_band" data-place="home_band_more">${esc(t.insideH)} &rarr;</a></div>`,
      `<p class="bk-gift">${esc(t.giftLine)}</p>`,
      '</div>',
      `<a class="bk-shot" href="${sp}?src=home_band" data-place="home_band_phone"><img src="/assets/breakaway/phone-${lang}.webp" alt="${esc(t.insideAlt)}" width="780" height="1688" loading="lazy" decoding="async" /></a>`,
      '</div></div>',
      swap,
      '</section>',
      '<!-- BK-BAND end -->',
    ].join(nl);
    const cardHtml = [
      '<!-- BK-CARD start -->',
      `<a class="bk-card" href="${sp}?src=home_programs" data-place="home_programs_breakaway"><div><div class="bk-kick">🎄 ${esc(t.kicker)}</div><div class="bk-word" aria-hidden="true">BREAK<span>AWAY</span></div></div><div class="pr"><b data-bk-p>${esc(p.xl)}</b><small data-bk-xmas>${esc(fill(t.priceUnder, { regular: p.rl }))}</small></div></a>`,
      '<!-- BK-CARD end -->',
    ].join(nl);
    const bandRe = /<!-- BK-BAND start[\s\S]*?<!-- BK-BAND end -->\r?\n/;
    const cardRe = /[ \t]*<!-- BK-CARD start -->[\s\S]*?<!-- BK-CARD end -->\r?\n/;
    if (bandRe.test(html)) html = html.replace(bandRe, () => bandHtml + nl);
    else {
      const at = /(\r?\n)(<!-- ═+ STRIP ═+ -->)/;
      if (!at.test(html)) { console.error('NO strip marker in', file); process.exitCode = 1; continue; }
      html = html.replace(at, (all, br, strip) => `${br}${bandHtml}${nl}${nl}${strip}`);
    }
    if (cardRe.test(html)) html = html.replace(cardRe, (m) => m.match(/^[ \t]*/)[0] + cardHtml.split(nl).join(nl + m.match(/^[ \t]*/)[0]) + nl);
    else {
      const at = /^([ \t]*)<div class="prog-grid">/m;
      if (!at.test(html)) { console.error('NO programs grid in', file); process.exitCode = 1; continue; }
      html = html.replace(at, (all, ind) => cardHtml.split(nl).map((l) => ind + l).join(nl) + nl + all);
    }
    fs.writeFileSync(file, html);
    console.log('BREAKAWAY band + programs card in', file);
  }
}

// ── --links: homepage links (added once; marker data-place="home_breakaway") and the sitemap ──
function links() {
  for (const lang of LANGS) {
    const file = lang === 'en' ? 'index.html' : `${lang}/index.html`;
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('data-place="home_breakaway"')) { console.log('links already in', file); continue; }
    const t = T[lang];
    const sp = salesPath(lang);
    const nl = html.includes('\r\n') ? '\r\n' : '\n';
    let out = html;
    // 1) Hero: a red chip above the pills ("🎄 BREAKAWAY: the Christmas break program →").
    const heroAt = /([ \t]*)<div class="hero-pills">/;
    if (!heroAt.test(out)) { console.error('NO hero pills in', file); process.exitCode = 1; continue; }
    out = out.replace(heroAt, (all, ind) => `${ind}<a href="${sp}?src=home_hero" data-place="home_breakaway" style="display:inline-flex;align-items:center;gap:8px;margin-bottom:14px;padding:9px 15px;border-radius:999px;background:rgba(226,87,76,.16);border:1px solid rgba(226,87,76,.55);color:#fff;font-size:13px;font-weight:700;letter-spacing:.02em;text-decoration:none;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)">🎄 ${esc(t.menuLink)} <span aria-hidden="true" style="color:#E2574C">&rarr;</span></a>${nl}${all}`);
    // 2) Phone menu: first line, red, above the gift link.
    const menuAt = /(<div class="mobile-menu" id="mobileMenu">\r?\n)([ \t]*)/;
    if (!menuAt.test(out)) { console.error('NO phone menu in', file); process.exitCode = 1; continue; }
    out = out.replace(menuAt, (all, open, ind) => `${open}${ind}<a href="${sp}?src=menu" data-place="menu_breakaway" style="color:#E2574C">🎄 ${esc(t.menuLink)}</a>${nl}${ind}`);
    // 3) Footer: right above the gift row.
    const footAt = /^([ \t]*)<li><a href="[^"]*gift\?src=footer" data-place="footer_gift">/m;
    if (!footAt.test(out)) { console.error('NO footer gift row in', file); process.exitCode = 1; continue; }
    out = out.replace(footAt, (all, ind) => `${ind}<li><a href="${sp}?src=footer" data-place="footer_breakaway">${esc(t.menuLink)}</a></li>${nl}${all}`);
    fs.writeFileSync(file, out);
    console.log('hero, menu and footer links added to', file);
  }
  const sm = fs.readFileSync('sitemap.xml', 'utf8');
  if (sm.includes('<loc>https://elitehockeydrills.com/breakaway</loc>')) { console.log('sitemap already lists /breakaway'); return; }
  const nl = sm.includes('\r\n') ? '\r\n' : '\n';
  const today = new Date().toISOString().slice(0, 10);
  const alts = [...LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${salesPath(l)}"/>`),
    '    <xhtml:link rel="alternate" hreflang="x-default" href="https://elitehockeydrills.com/breakaway"/>'].join(nl);
  const block = LANGS.map((l) => `  <url><loc>https://elitehockeydrills.com${salesPath(l)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority>${nl}${alts}${nl}  </url>`).join(nl);
  fs.writeFileSync('sitemap.xml', sm.replace('</urlset>', `${block}${nl}</urlset>`));
  console.log('sitemap: /breakaway added in six languages');
}
