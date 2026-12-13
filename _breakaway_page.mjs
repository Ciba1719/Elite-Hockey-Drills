// _breakaway_page.mjs — the BREAKAWAY sales page (interactive version, Dec 2026). One function,
// page(lang), used by _build_breakaway_page.mjs. Texts: netlify/lib/breakaway-i18n/<lang>.mjs (old
// parts) and netlify/lib/breakaway-i18n/page/<lang>.mjs (interactive parts). Program facts shown
// on the page (sessions, calendar, first exercises, The Shift, tests): page/program.mjs, written
// by _breakaway/export-sales.mjs. Price and the date it changes: netlify/lib/breakaway.mjs.
import { T, LANGS, PRICE, XMAS_END, salesPath } from './netlify/lib/breakaway.mjs';
import PROGRAM from './netlify/lib/breakaway-i18n/page/program.mjs';
import en from './netlify/lib/breakaway-i18n/page/en.mjs';
import cs from './netlify/lib/breakaway-i18n/page/cs.mjs';
import sv from './netlify/lib/breakaway-i18n/page/sv.mjs';
import de from './netlify/lib/breakaway-i18n/page/de.mjs';
import fi from './netlify/lib/breakaway-i18n/page/fi.mjs';
import ru from './netlify/lib/breakaway-i18n/page/ru.mjs';
import { X as TEST_T } from './netlify/lib/breakaway-test.mjs';

export const PAGE_T = { en, cs, sv, de, fi, ru };
const NAMES = { en: 'English', cs: 'Čeština', sv: 'Svenska', de: 'Deutsch', fi: 'Suomi', ru: 'Русский' };
const LOCALE = { en: 'en-GB', cs: 'cs-CZ', sv: 'sv-SE', de: 'de-DE', fi: 'fi-FI', ru: 'ru-RU' };
// The day presents are opened: 25 Dec in English, Christmas Eve in cs/sv/de/fi, New Year in Russian.
const GIFT_DAY = { en: [2026, 11, 25], cs: [2026, 11, 24], sv: [2026, 11, 24], de: [2026, 11, 24], fi: [2026, 11, 24], ru: [2027, 0, 1] };
const SESSIONS = 19;
const homeLink = (l) => (l === 'en' ? '/' : `/${l}/`);
const appLink = (l) => (l === 'en' ? '/app?src=breakaway' : `/${l}/app.html?src=breakaway`);
const esc = (s) => String(s).replace(/&(?!(nbsp|amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// "$2.58", "63 Kč", "29 kr", "2,58 €": the price of one session, and what the Christmas price saves.
function money(lang, minor) {
  const cur = PRICE[lang].cur;
  const v = minor / 100;
  if (cur === 'usd') return `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
  if (cur === 'czk') return `${Math.round(v).toLocaleString('cs-CZ').replace(/ /g, ' ')} Kč`;
  if (cur === 'sek') return `${Math.round(v)} kr`;
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')} €`;
}

export function page(lang) {
  const t = T[lang];
  const x = PAGE_T[lang];
  const g = PROGRAM[lang];
  if (t.__placeholder) throw new Error(`${lang}: texts not translated yet (netlify/lib/breakaway-i18n/${lang}.mjs)`);
  for (const k of Object.keys(PAGE_T.en)) if (x[k] === undefined || x[k] === '') throw new Error(`${lang}: page text "${k}" is missing`);
  const p = PRICE[lang];
  const url = `https://elitehockeydrills.com${salesPath(lang)}`;
  const ru_ = lang === 'ru';
  const display = ru_ ? "'Oswald'" : "'Bebas Neue'";
  const fonts = ru_ ? 'breakaway-ru.css' : 'breakaway.css'; // the site's own font files (see _build_fonts.mjs)
  const phone = `/assets/breakaway/phone-${lang}.webp`;
  const phone2 = `/assets/breakaway/shift-${lang}.webp`;
  const per = { x: money(lang, p.xmas / SESSIONS), r: money(lang, p.regular / SESSIONS) };
  const save = money(lang, p.regular - p.xmas);
  const arrow = '<svg class="ar" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // the price never breaks apart when a button has to wrap on a small phone
  const ctaText = (price) => fill(t.cta, { price: String(price).replace(/ /g, '\u00a0') }).replace(' — ', ' —\u00a0');
  const buy = (place, cls = 'btn') => `<a class="${cls}" data-buy="${place}" rel="nofollow" href="/api/breakaway-checkout?lang=${lang}&amp;src=site"><span data-cta>${esc(ctaText(p.xl))}</span>${arrow}</a>`;
  const trust = `<ul class="trust">${x.trust.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
  const cd = (cls = '') => `<div class="cd ${cls}" data-xmas><div class="cd-t">${esc(x.cdTitle)}</div><div class="cd-g" data-cd>${x.cdUnits.map((u, i) => `<div><b data-u="${i}">--</b><span>${esc(u)}</span></div>`).join('')}</div></div>`;
  const kick = (n, s) => `<div class="k rv"><i>${n}</i>${esc(s)}</div>`;
  const alternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${salesPath(l)}" />`).join('\n');
  const langNav = LANGS.map((l) => (l === lang ? `<span aria-current="page">${NAMES[l]}</span>` : `<a href="${salesPath(l)}" hreflang="${l}" lang="${l}">${NAMES[l]}</a>`)).join(' · ');
  const mqSet = x.marquee.map((s) => `<span>${esc(s)}</span><span aria-hidden="true">/</span>`).join('');
  const s1 = g.sessions[0];
  const blocks = [];
  g.s1.open.forEach((e, i) => {
    if (!i || g.s1.open[i - 1].b !== e.b) blocks.push(`<div class="blk">${esc(e.b)}</div>`);
    blocks.push(`<button class="exr" type="button" data-ex="${i}"><span class="th"><img src="${e.img}" width="480" height="270" loading="lazy" alt="" /></span><span><b>${esc(e.n)}</b><span class="ds" data-dose="${i}">${esc(e.d[1])}</span><span class="nt" data-note="${i}">${esc(e.note[1])}</span></span></button>`);
  });
  const lock = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2M6 10h12v10H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

  const data = {
    L: lang, loc: LOCALE[lang], END: XMAS_END, P: { x: p.xl, r: p.rl }, per, cta: t.cta, perT: x.perSession,
    cur: p.cur.toUpperCase(), cdu: x.cdUnits,
    steps: x.gapSteps, lbl: [x.lblYou, x.lblThem, x.k1], ph: t.phases.map((q) => q.n),
    ses: g.sessions, days: g.days, w: g.w,
    cal: { rest: x.calRest, restP: x.calRestP, retestP: x.calRetestP, plus: x.calPlusTest, late: x.calLate },
    s1: { open: g.s1.open.map((e) => ({ n: e.n, v: e.v, d: e.d, note: e.note })), locked: g.s1.locked },
    sh: { vs: g.shift.parts.map((q) => q.v), secs: g.shift.secs, wk1: g.shift.wk1, wk2: g.shift.wk2, moves: x.shMoves, rest: x.shRest, tease: x.shTease,
      doneP: x.shDoneP, ready: x.shReady, go: x.shGo, goWord: x.shGoWord, stop: x.shStop, again: x.shAgain },
    tests: g.tests.map((q) => ({ n: q.n, v: q.v, better: q.better })),
    gift: { d: GIFT_DAY[lang], t: x.giftXmas, t1: x.giftXmas1 },
    t1: { bad: x.t1Bad, err: x.t1Err },
  };

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<!-- Google tag (gtag.js) -->
<script async src="/assets/visits.js"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-JH623WRMN8');document.documentElement.className='js';</script>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#070708" />
<!-- Built by _build_breakaway_page.mjs (page: _breakaway_page.mjs). Texts: netlify/lib/breakaway-i18n/${lang}.mjs and page/${lang}.mjs -->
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
<link href="/assets/fonts/${fonts}" rel="stylesheet" />
<link rel="preload" as="image" href="/assets/breakaway/hero-poster.jpg" />
<style>
:root{--bg:#070708;--card:#0E0E13;--line:#22222b;--fg:#ECEDEF;--mut:#9DA2AC;--dim:#5A5F6B;--gold:#E8B777;--ice:#5DB4E5;--red:#E2574C;--disp:${display},'Arial Narrow',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{background:var(--bg);color:var(--fg);font-family:'Inter Tight',system-ui,-apple-system,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:var(--ice)}
button{font-family:inherit}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
.prog{position:fixed;left:0;top:0;height:3px;width:100%;z-index:70;background:linear-gradient(90deg,var(--red),var(--gold));transform:scaleX(0);transform-origin:0 50%;pointer-events:none}
.js .rv{opacity:0;transform:translateY(24px);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.8,.2,1);transition-delay:var(--d,0s)}
.js .rv.in{opacity:1;transform:none}
.top{position:absolute;left:0;right:0;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;font-size:12px;letter-spacing:.18em;text-transform:uppercase}
.top a{color:#D5D8DE;text-decoration:none;text-shadow:0 1px 8px rgba(0,0,0,.8)}

/* ---------- hero ---------- */
.hero{position:relative;overflow:hidden;padding:0 0 46px;background:var(--bg)}
.hv{position:absolute;left:0;right:0;top:0;height:min(104vw,560px);z-index:0;background:#0b0d12 url(/assets/breakaway/hero-poster.jpg) 50% 40%/cover no-repeat}
.hv video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 40%;opacity:0;transition:opacity .8s}
.hv video.on{opacity:1}
.hv:after{content:"";position:absolute;inset:0;background:radial-gradient(70% 55% at 10% 35%,rgba(226,87,76,.30),transparent 70%),radial-gradient(55% 45% at 95% 15%,rgba(93,180,229,.20),transparent 70%),linear-gradient(180deg,rgba(7,7,8,.62) 0%,rgba(7,7,8,.12) 28%,rgba(7,7,8,.62) 62%,var(--bg) 96%)}
#snow{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}
.hgrid{position:relative;z-index:2;display:grid;gap:34px;align-items:center;padding-top:min(35vw,220px)}
.kicker{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.13em;line-height:1.5;text-transform:uppercase;color:var(--gold);padding:7px 12px;border-radius:100px;border:1px solid rgba(232,183,119,.4);background:rgba(7,7,8,.55);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.logo{position:relative;font-family:var(--disp);font-weight:${ru_ ? 600 : 400};font-size:${ru_ ? 'clamp(54px,14.6vw,132px)' : 'clamp(70px,19vw,168px)'};line-height:.84;letter-spacing:.005em;margin-top:16px;white-space:nowrap;text-shadow:0 6px 40px rgba(0,0,0,.6)}
.logo b{font-weight:inherit;display:inline-block}
.logo .a{color:var(--red);animation:away 1.15s cubic-bezier(.2,.9,.2,1) .2s both}
.logo:after{content:"";position:absolute;left:0;bottom:-.1em;height:.05em;width:100%;max-width:6.2em;background:linear-gradient(90deg,transparent,var(--red));transform-origin:0 50%;animation:streak 1s cubic-bezier(.2,.9,.2,1) .55s both}
@keyframes away{0%{transform:translateX(-.55em) skewX(-16deg);opacity:0}55%{transform:translateX(.07em) skewX(-7deg);opacity:1}100%{transform:none;opacity:1}}
@keyframes streak{0%{transform:scaleX(0);opacity:0}100%{transform:scaleX(1);opacity:1}}
h1{font-family:var(--disp);font-weight:500;font-size:clamp(34px,7.4vw,60px);line-height:.98;letter-spacing:.01em;margin-top:26px}
h1 span{display:block;color:var(--red)}
.lead{margin-top:14px;font-size:16.5px;color:#D0D3DA;max-width:54ch}
.cd{margin-top:22px}
.cd-t{font-size:11.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--red);margin-bottom:8px}
.cd-g{display:flex;gap:8px}
.cd-g div{min-width:66px;padding:10px 8px 8px;border-radius:14px;background:rgba(14,14,19,.78);border:1px solid rgba(226,87,76,.38);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);text-align:center}
.cd-g b{display:block;font-family:var(--disp);font-weight:500;font-size:36px;line-height:1;font-variant-numeric:tabular-nums;color:#fff}
.cd-g span{display:block;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);margin-top:4px}
.cd.mid .cd-t{text-align:center}.cd.mid .cd-g{justify-content:center}
.btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:460px;margin-top:22px;padding:19px 24px;border-radius:100px;background:linear-gradient(180deg,#F5CE97,#E8B777 55%,#D8A05C);color:#1A0F00;font-weight:800;font-size:17px;text-decoration:none;letter-spacing:.01em;box-shadow:0 18px 44px -14px rgba(232,183,119,.62),inset 0 1px 0 rgba(255,255,255,.55);transition:transform .15s,box-shadow .2s}
.btn:after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:38%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.6),transparent);transform:skewX(-20deg);animation:shine 4.4s ease-in-out infinite}
@keyframes shine{0%,64%{left:-60%}100%{left:135%}}
.btn:hover{transform:translateY(-2px);box-shadow:0 22px 50px -14px rgba(232,183,119,.8),inset 0 1px 0 rgba(255,255,255,.55)}
.btn .ar{flex:none;transition:transform .2s}.btn:hover .ar{transform:translateX(4px)}
.btn.line{background:none;color:var(--gold);border:1.5px solid rgba(232,183,119,.6);box-shadow:none}.btn.line:after{display:none}
.trust{list-style:none;display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:14px;font-size:13.5px;color:#C8CCD3}
.trust li:before{content:"✓";color:var(--gold);font-weight:800;margin-right:6px}
.pnote{margin-top:10px;font-size:13.5px;color:var(--mut)}
.what{margin-top:16px;max-width:54ch;padding-left:12px;border-left:2px solid var(--gold);font-size:14.5px;line-height:1.45;color:#fff}
.after{margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.12)}
.after b{display:block;font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}
.after ol{list-style:none;margin:10px 0 0;padding:0;counter-reset:af}
.after li{position:relative;margin-top:9px;padding-left:30px;font-size:14.5px;line-height:1.45;color:#D0D3DA;counter-increment:af}
.after li:before{content:counter(af);position:absolute;left:0;top:1px;width:20px;height:20px;border-radius:50%;border:1px solid rgba(232,183,119,.6);color:var(--gold);font-size:11.5px;font-weight:800;line-height:20px;text-align:center}
.giftline{margin-top:12px;font-size:14px;color:var(--gold)}
.giftline a{color:var(--gold)}
.payfail{margin-top:16px;padding:12px 14px;border-radius:12px;background:rgba(226,87,76,.1);border:1px solid rgba(226,87,76,.35);color:#f0a8a1;font-size:14px}
.phone{justify-self:center;width:min(280px,74vw);border-radius:38px;padding:10px;background:linear-gradient(160deg,#2a2a33,#0c0c10);box-shadow:0 40px 80px -30px rgba(0,0,0,.9),0 0 0 1px #2c2c36,0 0 80px -20px rgba(226,87,76,.35);transform:rotate(2deg);transition:transform .2s ease-out;will-change:transform}
.phone img{display:block;width:100%;height:auto;border-radius:30px}
.hero .phone{animation:float 6s ease-in-out infinite}
@keyframes float{0%,100%{translate:0 0}50%{translate:0 -10px}}

/* ---------- numbers + moving line ---------- */
.stats{position:relative;z-index:2;display:grid;grid-template-columns:repeat(2,1fr);gap:1px;background:var(--line);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.stats div{background:var(--bg);padding:24px 10px 20px;text-align:center}
.stats b{display:block;font-family:var(--disp);font-weight:500;font-size:62px;line-height:.9;color:#fff;font-variant-numeric:tabular-nums}
.stats div:nth-child(1) b{color:var(--red)}
.stats span{display:block;margin-top:6px;font-size:11.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.mq{overflow:hidden;padding:20px 0;border-bottom:1px solid var(--line);white-space:nowrap;-webkit-user-select:none;user-select:none}
.mq div{display:inline-flex;animation:mq 34s linear infinite;font-family:var(--disp);font-weight:500;font-size:clamp(40px,8vw,84px);line-height:1.05;text-transform:uppercase}
.mq span{padding:0 .28em}
.mq span:nth-child(odd){color:transparent;-webkit-text-stroke:1px rgba(236,237,239,.6)}
.mq span:nth-child(even){color:var(--red)}
@keyframes mq{to{transform:translateX(-50%)}}

/* ---------- sections ---------- */
section{position:relative;padding:72px 0;border-top:1px solid var(--line)}
.k{display:flex;align-items:center;gap:10px;font-size:12px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);margin-bottom:14px}
.k i{font-style:normal;color:var(--dim)}
.k:after{content:"";width:40px;height:1px;background:var(--gold);opacity:.5}
h2{font-family:var(--disp);font-weight:500;font-size:clamp(40px,8.4vw,68px);line-height:.95;letter-spacing:.01em}
h2 em{font-style:normal;color:var(--red)}
.sub{margin-top:14px;font-size:17px;color:#C8CCD3;max-width:60ch}
.big{margin-top:26px;font-family:var(--disp);font-weight:500;font-size:clamp(30px,6.4vw,50px);line-height:1.02;max-width:20ch}
.big em{font-style:normal;color:var(--red)}
.card{background:linear-gradient(180deg,#101017,#0B0B10);border:1px solid var(--line);border-radius:22px}

/* the gap */
.gapc{margin-top:26px;padding:18px 14px 18px;overflow:hidden}
.gap-h{padding:0 4px}
.gap-step{font-family:var(--disp);font-weight:500;font-size:46px;line-height:.9}
.gap-leg{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
.gap-leg i{display:inline-block;width:18px;height:0;border-top:3px solid var(--red);vertical-align:middle;margin-right:8px}
.gap-leg span:last-child i{border-top:3px dashed #7b808c}
#gapsvg{display:block;width:100%;margin-top:8px;touch-action:pan-y}
.rng{-webkit-appearance:none;appearance:none;display:block;width:100%;height:40px;background:transparent;margin-top:2px;cursor:pointer}
.rng::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:linear-gradient(90deg,var(--red) var(--f,0%),#2a2a33 var(--f,0%))}
.rng::-webkit-slider-thumb{-webkit-appearance:none;width:32px;height:32px;border-radius:50%;background:#fff;border:7px solid var(--red);margin-top:-13px;box-shadow:0 6px 20px rgba(226,87,76,.55)}
.rng::-moz-range-track{height:6px;border-radius:6px;background:#2a2a33}
.rng::-moz-range-progress{height:6px;border-radius:6px;background:var(--red)}
.rng::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:#fff;border:7px solid var(--red);box-shadow:0 6px 20px rgba(226,87,76,.55)}
.hint{text-align:center;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--dim);margin-top:2px}
.gap-caps{display:grid;gap:10px;margin-top:14px}
.cap{border-radius:14px;padding:14px 16px;border:1px solid var(--line);background:#0c0c11;min-height:104px}
.cap small{display:block;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;margin-bottom:6px;color:var(--mut)}
.cap p{font-size:16.5px;color:#E3E5EA;font-weight:600;line-height:1.35}
.cap.you{border-color:rgba(226,87,76,.5);background:linear-gradient(135deg,rgba(226,87,76,.16),#0c0c11 72%)}
.cap.you small{color:var(--red)}
.cap.them p{color:#9DA2AC}
.fine{margin-top:12px;font-size:12.5px;color:var(--dim)}

/* the plan */
.phases{display:grid;gap:12px;margin-top:26px}
.ph{position:relative;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px;overflow:hidden}
.ph:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--red)}
.ph:nth-child(2):before{background:var(--gold)}.ph:nth-child(3):before{background:var(--ice)}
.ph .w{font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}
.ph .n{font-family:var(--disp);font-weight:500;font-size:38px;line-height:1;margin-top:6px}
.ph p{margin-top:10px;color:#C8CCD3;font-size:15.5px}
.calc{margin-top:16px;padding:22px 14px 18px}
.calc h3{font-family:var(--disp);font-weight:500;font-size:clamp(32px,6.6vw,46px);line-height:1;padding:0 4px}
.calc .sub{font-size:15px;margin-top:8px;padding:0 4px}
.cal-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:0 4px;margin-top:16px}
.cal-top label{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.cal-top input{color-scheme:dark;background:#16161d;border:1px solid #3a3a47;border-radius:12px;color:#fff;font:700 16px 'Inter Tight',sans-serif;padding:11px 12px;min-height:46px}
.cal-ends{display:flex;gap:8px;align-items:stretch;margin:14px 4px 0}
.cal-ends div{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;border-radius:12px;padding:10px 12px;background:#16161d;border:1px solid var(--line)}
.cal-ends small{display:block;font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:var(--mut);font-weight:800}
.cal-ends b{font-family:var(--disp);font-size:25px;font-weight:500;line-height:1.1;display:block;margin-top:2px}
.cal-ends div:last-child{flex:1.45;border-color:rgba(232,183,119,.5)}.cal-ends div:last-child b{color:var(--gold)}
.cal-ends i{align-self:center;color:var(--dim);font-style:normal}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:14px}
.cal-grid .hd{font-size:10px;font-weight:700;text-align:center;color:var(--dim);text-transform:uppercase;letter-spacing:.04em;padding-bottom:2px;overflow:hidden}
.cal-grid button{position:relative;aspect-ratio:1/1.1;border-radius:10px;border:1px solid #1b1b23;background:#0c0c11;color:#4d525e;font:700 14px 'Inter Tight',sans-serif;cursor:pointer;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;animation:pop .45s cubic-bezier(.2,.9,.2,1) both;animation-delay:calc(var(--i)*12ms)}
@keyframes pop{0%{opacity:0;transform:scale(.7)}100%{opacity:1;transform:none}}
.cal-grid button i{width:6px;height:6px;border-radius:50%;background:transparent}
.cal-grid button u{position:absolute;top:2px;left:0;right:0;text-align:center;text-decoration:none;font-size:8.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
.cal-grid button.s{color:#fff;background:#17171f;border-color:#2e2e3a}
.cal-grid button.p0 i{background:var(--red)}.cal-grid button.p1 i{background:var(--gold)}.cal-grid button.p2 i{background:var(--ice)}
.cal-grid button.rt{background:linear-gradient(135deg,rgba(232,183,119,.38),#17171f);border-color:var(--gold);color:var(--gold)}
.cal-grid button.rt i{background:var(--gold)}
.cal-grid button.on{box-shadow:0 0 0 2px #fff}
.cal-leg{display:flex;flex-wrap:wrap;gap:6px 16px;margin:12px 4px 0;font-size:12px;color:var(--mut)}
.cal-leg i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--red)}
.cal-leg span:nth-child(2) i{background:var(--gold)}.cal-leg span:nth-child(3) i{background:var(--ice)}
.cal-det{margin:14px 4px 0;padding:14px 16px;border-radius:14px;background:#16161d;border-left:4px solid var(--red);min-height:118px}
.cal-det small{font-size:11.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--mut)}
.cal-det b{display:block;font-family:var(--disp);font-size:30px;font-weight:500;line-height:1.05;margin-top:4px}
.cal-det p{font-size:14.5px;color:#C8CCD3;margin-top:6px}
.cal-late{margin:14px 4px 0;font-size:14px;color:#F08D84;font-weight:700}

/* the shift */
#shift{background:radial-gradient(80% 55% at 50% 0%,rgba(226,87,76,.2),transparent 70%),#08080b}
.shg{display:grid;gap:28px;margin-top:6px;align-items:center}
.pills{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
.pills button{border:1px solid #3a3a47;background:#121218;color:#C8CCD3;border-radius:100px;padding:11px 17px;font:700 14.5px 'Inter Tight',sans-serif;cursor:pointer;min-height:44px}
.pills button[aria-pressed=true]{background:#fff;color:#111;border-color:#fff}
.tease{margin-top:12px;font-size:14.5px;color:var(--gold);font-weight:700}
.shbox{padding:22px 16px 20px;text-align:center}
.ring{position:relative;width:min(270px,70vw);aspect-ratio:1;margin:0 auto}
.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:8}
.ring .bg{stroke:#1d1d25}.ring .fg{stroke:var(--red);stroke-linecap:round;stroke-dasharray:339.3;stroke-dashoffset:0}
.ring .in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.ring .num{font-family:var(--disp);font-weight:500;font-size:104px;line-height:.86;font-variant-numeric:tabular-nums}
.ring .mv{font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin-top:8px;min-height:20px;padding:0 26px}
.shbox.live .ring{filter:drop-shadow(0 0 26px rgba(226,87,76,.55))}
.shbox.live .num{color:var(--red)}
.shbtn{display:inline-flex;align-items:center;justify-content:center;gap:10px;margin-top:18px;padding:16px 28px;border-radius:100px;border:0;background:var(--red);color:#fff;font:800 17px 'Inter Tight',sans-serif;cursor:pointer;box-shadow:0 14px 36px -12px rgba(226,87,76,.8);min-height:54px}
.shbox.live .shbtn{background:#1d1d25;box-shadow:none;color:#C8CCD3}
.shv{position:relative;margin-top:18px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:#000;aspect-ratio:16/9}
.shv video{display:block;width:100%;height:100%;object-fit:cover}
.shv video[hidden]{display:none}
.shres{margin-top:16px;padding:18px 16px;border-radius:16px;border:1px solid rgba(226,87,76,.5);background:linear-gradient(135deg,rgba(226,87,76,.16),#0c0c11 72%);text-align:left}
.shres b{display:block;font-family:var(--disp);font-weight:500;font-size:40px;line-height:1}
.shres p{margin-top:8px;font-size:16px;color:#E3E5EA}
.shres .btn{margin-top:14px;max-width:none;padding:16px 16px;font-size:16px}
.quote{margin-top:22px;font-family:var(--disp);font-weight:500;font-size:clamp(26px,5.4vw,38px);line-height:1.04;color:#fff;padding-left:16px;border-left:3px solid var(--red);max-width:24ch}

/* look inside */
.ins{display:grid;gap:30px;margin-top:22px;align-items:start}
.sess{overflow:hidden;box-shadow:0 40px 90px -40px #000}
.sess-h{padding:18px 18px 16px;background:linear-gradient(135deg,rgba(226,87,76,.22),transparent 62%);border-bottom:1px solid var(--line)}
.sess-h small{font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}
.sess-h b{display:block;font-family:var(--disp);font-size:34px;font-weight:500;line-height:1;margin-top:6px}
.sess-h p{font-size:14px;color:#C8CCD3;margin-top:6px}
.sess .pills{margin:14px 18px 6px}
.blk{padding:14px 18px 6px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}
.exr{display:grid;grid-template-columns:96px 1fr;gap:13px;align-items:start;width:100%;text-align:left;background:none;border:0;border-top:1px solid #17171e;color:inherit;padding:13px 18px;cursor:pointer;font:inherit}
.exr:hover{background:#12121a}
.exr .th{position:relative;display:block;aspect-ratio:16/10;border-radius:10px;overflow:hidden;background:#111}
.exr .th img{display:block;width:100%;height:100%;object-fit:cover}
.exr .th:after,.tst:after{content:"";position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(7,7,8,.72) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 7l9 5-9 5z' fill='%23fff'/%3E%3C/svg%3E") 55% 50%/20px no-repeat;border:1px solid rgba(255,255,255,.5)}
.exr b{display:block;font-size:15.5px;font-weight:800;line-height:1.25}
.exr .ds{display:inline-block;margin-top:5px;font-family:var(--disp);font-weight:500;font-size:21px;color:var(--gold);line-height:1}
.exr .nt{display:block;font-size:13px;color:var(--mut);margin-top:5px;line-height:1.4}
.lck{padding:13px 18px;border-top:1px solid #17171e;display:flex;align-items:center;gap:12px;color:#6d727d;font-weight:700;font-size:15px}
.lck span{filter:blur(4px);-webkit-user-select:none;user-select:none}
.lockbox{padding:20px 18px 22px;border-top:1px solid var(--line);background:linear-gradient(180deg,rgba(232,183,119,.1),transparent);text-align:center}
.lockbox p{font-size:14.5px;color:#D5D8DE;font-weight:600}
.lockbox .btn{margin-top:14px}
.insidecap{margin-top:14px;font-size:14px;color:var(--mut);text-align:center;max-width:300px;margin-left:auto;margin-right:auto}

/* the proof */
.tests{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:22px}
.tst{position:relative;border-radius:16px;overflow:hidden;border:1px solid var(--line);aspect-ratio:4/3;background:#111;cursor:pointer;padding:0;color:#fff;text-align:left;font:inherit}
.tst img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(.7) brightness(.55) contrast(1.1);transition:filter .3s,transform .5s}
.tst:hover img{filter:none;transform:scale(1.05)}
.tst b{position:absolute;left:12px;top:8px;font-family:var(--disp);font-weight:500;font-size:30px;color:var(--gold);line-height:1}
.tst span{position:absolute;left:12px;right:12px;bottom:10px;font-weight:800;font-size:15px;line-height:1.2;text-shadow:0 1px 8px #000}
.tst:after{left:auto;right:10px;top:10px;margin:0}
.tc{margin-top:16px;padding:20px 14px 16px}
.tc h3{font-family:var(--disp);font-weight:500;font-size:30px;line-height:1;padding:0 4px}
.tc .sub{font-size:14.5px;margin-top:6px;padding:0 4px}
.tc-row{display:grid;grid-template-columns:1.3fr .8fr .8fr .75fr;gap:8px;align-items:center;padding:9px 4px;border-top:1px solid #17171e;font-size:13.5px;font-weight:700}
.tc-row.hd{border:0;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);font-weight:800;margin-top:10px}
.tc-row.hd span:not(:first-child){text-align:center}
.tc-row em{font-style:normal;color:var(--dim);font-weight:600}
.tc-row input{width:100%;min-width:0;background:#16161d;border:1px solid #3a3a47;border-radius:10px;color:#fff;font:700 16px 'Inter Tight',sans-serif;padding:10px 4px;text-align:center;-moz-appearance:textfield;appearance:textfield}
.tc-row input::-webkit-outer-spin-button,.tc-row input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.tc-row input.d42{border-color:rgba(232,183,119,.6);animation:glow 2.2s ease-in-out infinite}
@keyframes glow{0%,100%{box-shadow:0 0 0 0 rgba(232,183,119,0)}50%{box-shadow:0 0 0 4px rgba(232,183,119,.22)}}
.tc-row .chg{font-family:var(--disp);font-weight:500;font-size:21px;text-align:center;color:var(--dim)}
.chg.up{color:#6FD08C}.chg.dn{color:var(--red)}
.tc .fine{color:var(--gold);font-weight:700;font-size:13.5px;padding:0 4px}
.t1{display:block;margin-top:16px;padding:22px 18px 18px;scroll-margin-top:84px;background:linear-gradient(160deg,rgba(93,180,229,.14),#0B0B10 62%);border-color:rgba(93,180,229,.38)}
.t1 h3{font-family:var(--disp);font-weight:500;font-size:30px;line-height:1}
.t1 .sub{font-size:14.5px;margin-top:6px}
.t1-row{display:grid;gap:10px;margin-top:14px}
.t1-row input{width:100%;min-width:0;background:#16161d;border:1px solid #3a3a47;border-radius:14px;color:#fff;font:700 16px 'Inter Tight',sans-serif;padding:16px 14px}
.t1-row input:focus{outline:2px solid var(--ice);outline-offset:1px}
.t1-row .btn{margin:0;max-width:none;border:0;cursor:pointer;font-family:inherit;padding:16px 22px;font-size:16px;background:linear-gradient(180deg,#A6DAF7,#5DB4E5 60%,#4A9FD0);color:#04121C;box-shadow:0 16px 36px -16px rgba(93,180,229,.7),inset 0 1px 0 rgba(255,255,255,.55)}
.t1-row .btn:hover{box-shadow:0 20px 42px -16px rgba(93,180,229,.85),inset 0 1px 0 rgba(255,255,255,.55)}
.t1-row .btn[disabled]{opacity:.6;cursor:default}
.t1 .hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.t1-fine{margin-top:10px;font-size:12.5px;line-height:1.5;color:var(--mut)}.t1-fine a{color:var(--mut)}
.t1-msg{margin-top:10px;font-size:14px;font-weight:700;color:#f0a8a1}
.t1-ok{margin-top:14px;font-size:15.5px;line-height:1.45;font-weight:700;color:#6FD08C}
.t1.done .t1-row,.t1.done .t1-fine{display:none}
.t1line{margin-top:6px;color:var(--ice)}.t1line a{color:var(--ice)}

/* what you get */
.gets{display:grid;gap:30px;align-items:start;margin-top:26px}
.gets ul.list{list-style:none;display:grid;gap:12px}
.gets ul.list li{display:flex;gap:12px;font-size:16.5px;color:#D5D8DE}
.gets ul.list li:before{content:"✓";flex:none;width:26px;height:26px;border-radius:50%;background:rgba(232,183,119,.12);color:var(--gold);font-weight:800;display:flex;align-items:center;justify-content:center;font-size:14px}
.pc{position:relative;border-radius:24px;padding:26px 22px;background:linear-gradient(160deg,rgba(232,183,119,.18),#0E0E13 58%);border:1px solid rgba(232,183,119,.42);overflow:hidden}
.pc .wm{font-family:var(--disp);font-weight:${ru_ ? 600 : 400};font-size:30px;line-height:1}.pc .wm span{color:var(--red)}
.pc .was{margin-top:14px;font-size:14.5px;color:var(--mut)}.pc .was s{color:#C8CCD3}
.pc .lab{font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin-top:10px}
.pc .now{font-family:var(--disp);font-weight:500;font-size:96px;line-height:.9;color:#fff;margin-top:2px}
.pc .sv{display:inline-block;margin-top:10px;background:var(--red);color:#fff;font-weight:800;font-size:13px;border-radius:100px;padding:6px 12px}
.pc .per{margin-top:10px;color:#C8CCD3;font-size:15px}
.pc .btn{max-width:none}

.not p{margin-top:14px;font-size:19px;color:#C8CCD3;padding-left:18px;border-left:3px solid var(--red);max-width:60ch}
.not p:last-child{color:#fff;font-weight:700}
.giftbox{display:grid;gap:24px;align-items:center;background:linear-gradient(135deg,rgba(232,183,119,.14),rgba(14,14,19,.7) 60%);border:1px solid rgba(232,183,119,.3);border-radius:22px;padding:28px 22px}
.gname{display:block;margin-top:18px;max-width:420px}
.gname span{display:block;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);margin-bottom:6px}
.gname input{width:100%;background:#16161d;border:1px solid #3a3a47;border-radius:12px;color:#fff;font:700 16px 'Inter Tight',sans-serif;padding:13px 14px}
.gxmas{margin-top:14px;font-size:14.5px;color:var(--gold);font-weight:700}
.giftcard{justify-self:center;width:min(320px,100%);background:#fff;color:#111;border-radius:14px;padding:20px 20px 18px;transform:rotate(-3deg);box-shadow:0 30px 60px -24px rgba(0,0,0,.9);transition:transform .2s ease-out}
.giftcard b{display:block;font-family:var(--disp);font-weight:${ru_ ? 600 : 400};font-size:46px;line-height:.9}.giftcard b span{color:var(--red)}
.giftcard small{display:block;margin-top:6px;font-size:12.5px;color:#444}
.giftcard .to{display:flex;align-items:baseline;gap:8px;margin-top:14px;border-bottom:1px solid #bbb;padding-bottom:3px;font-size:12px;color:#666;min-height:32px}
.giftcard .to em{font-family:'Segoe Script','Bradley Hand','Snell Roundhand','Comic Sans MS',cursive;font-style:normal;font-size:21px;color:#111;line-height:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.giftcard i{display:block;margin-top:14px;font-style:normal;font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:800;font-size:18px;letter-spacing:.1em;border:2px dashed #111;border-radius:8px;padding:8px;text-align:center}
.coach{display:grid;gap:18px;align-items:center;grid-template-columns:96px 1fr;margin-top:18px}
.coach img{width:96px;height:96px;border-radius:50%;object-fit:cover;border:2px solid rgba(232,183,119,.5)}
.coach p{color:#C8CCD3;font-size:16px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.chips span{font-size:12.5px;font-weight:700;color:#D5D8DE;border:1px solid #33333f;border-radius:100px;padding:7px 12px;background:#0E0E13}
.faq{margin-top:20px;display:grid;gap:10px}
.faq details{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
.faq summary{cursor:pointer;font-weight:800;font-size:16px;list-style:none;display:flex;justify-content:space-between;gap:12px}
.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:"+";color:var(--gold)}
.faq details[open] summary:after{content:"−"}
.faq details[open]{border-color:rgba(232,183,119,.35)}
.faq p{margin-top:10px;color:#C8CCD3;font-size:15px}
.final{text-align:center;background:radial-gradient(80% 70% at 50% 100%,rgba(226,87,76,.24),transparent 70%)}
.final h2{max-width:16ch;margin:0 auto}
.final .sub{margin-left:auto;margin-right:auto}
.final .btn{margin-left:auto;margin-right:auto}
.final .trust{justify-content:center}
footer{padding:30px 0 130px;border-top:1px solid var(--line);font-size:13px;color:var(--dim);display:grid;gap:8px;text-align:center}
footer a{color:var(--mut)}footer [aria-current]{color:var(--gold)}

/* sticky buy bars + video window */
.bar{position:fixed;left:0;right:0;bottom:0;z-index:30;padding:8px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(7,7,8,.94);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid var(--line);transform:translateY(110%);transition:transform .25s}
.bar.on{transform:none}
.bar .btn{margin:0 auto;display:flex;padding:14px 20px;font-size:16px}
.bar .cdl{text-align:center;font-size:10.5px;font-weight:800;letter-spacing:.05em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:uppercase;color:#F08D84;margin-bottom:7px;font-variant-numeric:tabular-nums}
.stick{display:none}
.modal{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.86);display:none;align-items:center;justify-content:center;padding:14px}
.modal.on{display:flex}
.mbox{position:relative;width:min(760px,100%);max-height:100%;overflow:auto;background:#0E0E13;border:1px solid var(--line);border-radius:20px}
.mbox video{display:block;width:100%;aspect-ratio:16/9;background:#000}
.mt{padding:14px 18px 18px}
.mt b{display:block;font-size:18px;font-weight:800}
.mt .ds{display:inline-block;margin-top:4px;font-family:var(--disp);font-weight:500;font-size:24px;color:var(--gold)}
.mt p{color:#C8CCD3;font-size:14.5px;margin-top:6px}
.mx{position:absolute;top:10px;right:10px;z-index:2;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:rgba(7,7,8,.7);color:#fff;font-size:20px;cursor:pointer}
@media(max-width:480px){.pc .btn,.giftbox .btn,.lockbox .btn,.calc .btn,.shres .btn{padding-left:12px;padding-right:12px;gap:8px;font-size:clamp(14px,4.1vw,17px)}}
@media(max-width:360px){.btn{padding:17px 14px;font-size:15px;gap:8px}.pc .btn,.giftbox .btn,.lockbox .btn,.calc .btn,.shres .btn{padding-left:10px;padding-right:10px;gap:6px;font-size:13.5px}.bar .cdl{font-size:9.5px;letter-spacing:.02em}.bar .btn{font-size:15px}.cal-ends{gap:5px}.cal-ends div{padding:9px 8px}.cal-ends div:last-child{flex:1.15}.cal-ends b{font-size:19px}}
@media(max-width:400px){.cd-g div{min-width:0;flex:1}.cd-g b{font-size:32px}.tc-row{font-size:12.5px}}
@media(min-width:700px){.gap-caps{grid-template-columns:1fr 1fr}.stats{grid-template-columns:repeat(4,1fr)}.tests{grid-template-columns:repeat(4,1fr)}.calc,.gapc,.tc,.t1{padding-left:26px;padding-right:26px}.t1-row{grid-template-columns:1fr auto}}
@media(min-width:900px){
  .hero{padding-bottom:64px}
  .hv{height:100%}
  .hv:after{background:radial-gradient(60% 60% at 0% 40%,rgba(226,87,76,.26),transparent 70%),radial-gradient(45% 50% at 100% 10%,rgba(93,180,229,.18),transparent 70%),linear-gradient(90deg,rgba(7,7,8,.93) 0%,rgba(7,7,8,.72) 40%,rgba(7,7,8,.3) 72%,rgba(7,7,8,.6) 100%),linear-gradient(180deg,rgba(7,7,8,.3) 0%,transparent 30%,transparent 62%,var(--bg) 100%)}
  .hgrid{grid-template-columns:1.2fr .8fr;padding-top:92px;min-height:min(92vh,900px)}
  .phone{width:310px}
  .phases{grid-template-columns:repeat(3,1fr)}
  .plan2{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
  .shg{grid-template-columns:1fr 1fr;gap:48px}
  .ins{grid-template-columns:1.15fr .85fr;gap:48px}
  .gets{grid-template-columns:1.1fr .9fr;gap:48px}
  .giftbox{grid-template-columns:1.25fr .75fr;padding:44px}
  .bar{display:none}
  footer{padding-bottom:40px}
  .stick{display:flex;position:fixed;left:0;right:0;top:0;z-index:40;align-items:center;justify-content:center;gap:22px;padding:10px 20px;background:rgba(7,7,8,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line);transform:translateY(-110%);transition:transform .25s}
  .stick.on{transform:none}
  .stick .wm{font-family:var(--disp);font-size:26px;line-height:1}.stick .wm span{color:var(--red)}
  .stick .cdl{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#F08D84;font-variant-numeric:tabular-nums}
  .stick .btn{margin:0;width:auto;padding:11px 20px;font-size:14.5px}
}
@media(prefers-reduced-motion:reduce){.js .rv{opacity:1;transform:none;transition:none}.btn:after,.mq div,.logo .a,.logo:after,.hero .phone,.cal-grid button,.tc-row input.d42{animation:none}html{scroll-behavior:auto}}
</style>
</head>
<body>
<div class="prog" id="prog"></div>
<div class="stick" id="stick"><div class="wm" aria-hidden="true">BREAK<span>AWAY</span></div><div class="cdl" data-xmas><span>${esc(x.cdTitle)}</span> <span data-cdl></span></div>${buy('stick')}</div>
<header class="top"><a href="${homeLink(lang)}">Elite Hockey Drills</a><a href="#lang" aria-label="${esc(t.langs)}">🌐 ${lang.toUpperCase()}</a></header>
<main>
<div class="hero">
  <div class="hv"><video id="hv" muted playsinline loop preload="none" aria-hidden="true" tabindex="-1"></video></div>
  <canvas id="snow" aria-hidden="true"></canvas>
  <div class="wrap hgrid">
    <div>
      <div class="kicker">🎄 ${esc(t.kicker)}</div>
      <div class="logo" aria-hidden="true"><b>BREAK</b><b class="a">AWAY</b></div>
      <h1>${esc(t.h1a)} <span>${esc(t.h1b)}</span></h1>
      <p class="lead">${esc(t.lead)}</p>
      <div class="payfail" id="payfail" hidden>${esc(t.payErr)}</div>
      ${buy('hero')}
      <p class="what">${esc(t.what)}</p>
      ${trust}
      ${cd()}
      <p class="pnote" data-xmas>${esc(fill(t.priceUnder, { regular: p.rl }))}</p>
      <p class="giftline">🎁 <a href="#gift">${esc(t.giftLine)}</a></p>
      <p class="giftline t1line">⏱ <a href="#t1">${esc(x.t1Hero)}</a></p>
    </div>
    <figure class="phone" data-tilt="2"><img src="${phone}" width="390" height="844" alt="${esc(t.insideAlt)}" /></figure>
  </div>
</div>

<div class="stats">${[42, SESSIONS, 57, 4].map((n, i) => `<div><b data-n="${n}">${n}</b><span>${esc(x.stats[i])}</span></div>`).join('')}</div>
<div class="mq" aria-hidden="true"><div>${mqSet.repeat(4)}</div></div>

<section id="gap"><div class="wrap">
  ${kick('01', x.k1)}
  <h2 class="rv">${esc(t.gapH)}</h2>
  <p class="sub rv">${esc(t.gap[0])}</p>
  <div class="card gapc rv" id="gapc">
    <div class="gap-h"><div class="gap-step" id="gapstep">${esc(x.gapSteps[0].t)}</div><div class="gap-leg"><span><i></i>${esc(x.gapYou)}</span><span><i></i>${esc(x.gapThem)}</span></div></div>
    <svg id="gapsvg" role="img" aria-label="${esc(`${x.gapYou} / ${x.gapThem}`)}"></svg>
    <input class="rng" id="gaprng" type="range" min="0" max="600" value="0" step="1" aria-label="${esc(x.gapDrag)}" />
    <div class="hint">← ${esc(x.gapDrag)} →</div>
    <div class="gap-caps">
      <div class="cap them"><small>${esc(x.gapThem)}</small><p id="capthem">${esc(x.gapSteps[0].them)}</p></div>
      <div class="cap you"><small>${esc(x.gapYou)}</small><p id="capyou">${esc(x.gapSteps[0].you)}</p></div>
    </div>
    <p class="fine">${esc(x.gapNote)}</p>
  </div>
  <p class="big rv">${esc(t.gap[1])}</p>
  <p class="sub rv">${esc(t.gap[2])}</p>
</div></section>

<section id="plan"><div class="wrap">
  ${kick('02', x.k2)}
  <h2 class="rv">${esc(t.weeksH)}</h2>
  <div class="phases">${t.phases.map((q, i) => `<div class="ph rv" style="--d:${i * 0.08}s"><div class="w">${esc(q.w)}</div><div class="n">${esc(q.n)}</div><p>${esc(q.d)}</p></div>`).join('')}</div>
  <div class="card calc rv" id="calc">
    <h3>${esc(x.calH)}</h3>
    <p class="sub">${esc(x.calP)}</p>
    <div class="cal-top"><label for="calstart">${esc(x.calStart)}</label><input type="date" id="calstart" /></div>
    <div class="cal-ends"><div><small>${esc(g.w.day1)}</small><b id="cal1">–</b></div><i>→</i><div><small>${esc(g.w.day42)} · ${esc(g.w.retest)}</small><b id="cal42">–</b></div></div>
    <div class="plan2">
      <div>
        <div class="cal-grid" id="calgrid"></div>
        <div class="cal-leg">${t.phases.map((q) => `<span><i></i>${esc(q.n)}</span>`).join('')}</div>
      </div>
      <div>
        <div class="cal-det" id="caldet" aria-live="polite"></div>
        <p class="cal-late" id="callate" data-xmas hidden></p>
        ${buy('plan', 'btn line')}
      </div>
    </div>
  </div>
</div></section>

<section id="shift"><div class="wrap">
  ${kick('03', x.k3)}
  <div class="shg">
    <div>
      <h2 class="rv">${esc(x.shH)}</h2>
      <p class="sub rv">${esc(x.shP)}</p>
      <div class="pills rv" id="shlv" role="group" aria-label="${esc(g.w.level)}">${g.levels.map((l, i) => `<button type="button" data-lv="${i}" aria-pressed="${i === 1}">${esc(l.label)}</button>`).join('')}</div>
      <p class="tease rv" id="shtease"></p>
      <p class="quote rv">${esc(t.insideP)}</p>
    </div>
    <div class="card shbox rv" id="shbox">
      <div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" id="shring" cx="60" cy="60" r="54"/></svg><div class="in"><div class="num" id="shnum">40</div><div class="mv" id="shmv"></div></div></div>
      <button class="shbtn" id="shbtn" type="button">${esc(x.shGo)}</button>
      <div class="shv">${g.shift.parts.map((q, i) => `<video data-shv="${i}" muted playsinline loop preload="none" poster="${q.img}" aria-label="${esc(q.n)}"${i ? ' hidden' : ''}></video>`).join('')}</div>
      <div class="shres" id="shres" hidden><b>${esc(x.shDone)}</b><p id="shresp"></p>${buy('shift')}</div>
    </div>
  </div>
</div></section>

<section id="inside"><div class="wrap">
  ${kick('04', x.k4)}
  <h2 class="rv">${esc(x.inH)}</h2>
  <p class="sub rv">${esc(x.inP)}</p>
  <div class="ins">
    <div class="card sess rv">
      <div class="sess-h"><small>${esc(g.w.week)} 1 · ${esc(g.w.session)} 1 · <span id="inmin">${s1.mt[1]}</span> ${esc(g.w.min)}</small><b>${esc(s1.t)}</b><p>${esc(s1.f)}</p></div>
      <div class="pills" id="inlv" role="group" aria-label="${esc(g.w.level)}">${g.levels.map((l, i) => `<button type="button" data-lv="${i}" aria-pressed="${i === 1}">${esc(l.label)}</button>`).join('')}</div>
      ${blocks.join('\n      ')}
      <div id="inlocked">${g.s1.locked[1].map((n) => `<div class="lck">${lock}<span>${esc(n)}</span></div>`).join('')}</div>
      <div class="lockbox"><p>🔒 ${esc(x.inMore.replace('{n}', g.s1.locked[1].length))}</p><a class="btn" data-buy="inside" rel="nofollow" href="/api/breakaway-checkout?lang=${lang}&amp;src=site"><span>${esc(x.inUnlock)}</span>${arrow}</a></div>
    </div>
    <div class="rv"><figure class="phone" data-tilt="-2" style="transform:rotate(-2deg);margin:0 auto"><img src="${phone2}" width="390" height="844" loading="lazy" alt="${esc(t.insideAlt)}" /></figure><p class="insidecap">${esc(t.insideP)}</p></div>
  </div>
</div></section>

<section id="proof"><div class="wrap">
  ${kick('05', x.k5)}
  <h2 class="rv">${esc(t.proofH)}</h2>
  <p class="sub rv">${esc(t.proofP)}</p>
  <div class="tests">${g.tests.map((q, i) => `<button class="tst rv" type="button" data-test="${i}" style="--d:${i * 0.06}s"><img src="${q.img}" width="480" height="270" loading="lazy" alt="" /><b>0${i + 1}</b><span>${esc(t.tests[i])}</span></button>`).join('')}</div>
  <div class="card tc rv" id="tc">
    <h3>${esc(g.w.tests)}</h3>
    <p class="sub">${esc(x.tcP)}</p>
    <div class="tc-row hd"><span></span><span>${esc(g.w.day1)}</span><span>${esc(g.w.day42)}</span><span>${esc(g.w.change)}</span></div>
    ${g.tests.map((q, i) => `<div class="tc-row" data-row="${i}"><span>${esc(t.tests[i])} <em>${esc(q.unit)}</em></span><input type="number" inputmode="decimal" step="any" min="0" aria-label="${esc(`${t.tests[i]} ${g.w.day1}`)}" /><input class="d42" type="number" inputmode="decimal" step="any" min="0" placeholder="?" aria-label="${esc(`${t.tests[i]} ${g.w.day42}`)}" /><span class="chg">–</span></div>`).join('\n    ')}
    <p class="fine" id="tcempty">${esc(x.tcEmpty)}</p>
  </div>
  <form class="card t1 rv" id="t1" novalidate>
    <h3>${esc(x.t1H)}</h3>
    <p class="sub">${esc(x.t1P)}</p>
    <div class="t1-row"><input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="120" required placeholder="${esc(x.t1Ph)}" aria-label="${esc(x.t1Ph)}" /><button class="btn" type="submit">${esc(x.t1Btn)}${arrow}</button></div>
    <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
    <p class="t1-msg" id="t1msg" role="alert" hidden></p>
    <p class="t1-fine">${esc(x.t1Fine)} <span data-xmas>${esc(x.t1FineX)}</span> ${esc(x.t1Age)} <a href="${lang === 'en' ? '/privacy.html' : `/${lang}/privacy.html`}#day1-test">Privacy</a></p>
    <p class="t1-ok" id="t1ok" role="status" hidden>${esc(fill(x.t1Ok, { subject: TEST_T[lang].s }))}</p>
  </form>
</div></section>

<section id="get"><div class="wrap">
  ${kick('06', x.k6)}
  <h2 class="rv">${esc(t.getsH)}</h2>
  <div class="gets">
    <ul class="list">${t.gets.map((s, i) => `<li class="rv" style="--d:${i * 0.05}s">${esc(s)}</li>`).join('')}</ul>
    <div class="pc rv">
      <div class="wm" aria-hidden="true">BREAK<span>AWAY</span></div>
      <div class="was" data-xmas>${esc(x.regularL)}: <s>${esc(p.rl)}</s></div>
      <div class="lab" data-xmas>${esc(x.xmasL)}</div>
      <div class="now" data-price>${esc(p.xl)}</div>
      <div class="sv" data-xmas>${esc(fill(x.save, { save }))}</div>
      <p class="per" data-per>${esc(fill(x.perSession, { per: per.x }))}</p>
      ${cd()}
      ${buy('price')}
      ${trust}
      <p class="pnote">🔒 ${esc(t.secure)}</p>
      <div class="after"><b>${esc(x.afterH)}</b><ol>${x.after.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
    </div>
  </div>
</div></section>

<section class="not"><div class="wrap">
  ${kick('07', x.k7)}
  <h2 class="rv">${esc(t.notH)}</h2>
  ${t.not.map((s, i) => `<p class="rv" style="--d:${i * 0.1}s">${esc(s)}</p>`).join('')}
</div></section>

<section id="gift"><div class="wrap"><div class="giftbox rv">
  <div><h2>🎁 ${esc(t.giftH)}</h2><p class="sub">${esc(t.giftP)}</p>
    <label class="gname"><span>${esc(x.giftName)}</span><input type="text" id="gname" maxlength="24" autocomplete="off" /></label>
    <p class="gxmas" id="gxmas" hidden></p>
    ${buy('gift')}</div>
  <div class="giftcard" data-tilt="-3" aria-hidden="true"><b>BREAK<span>AWAY</span></b><small>${esc(t.cardSub)}</small><div class="to">${esc(t.cardFor)} <em id="gto"></em></div><i>BRK-····-····</i></div>
</div></div></section>

<section><div class="wrap">
  <h2 class="rv" style="font-size:clamp(30px,6vw,44px)">${esc(t.coachH)}</h2>
  <div class="coach rv"><img src="/coach-face.jpg" width="96" height="96" alt="Coach David Ciboch" loading="lazy" /><p>${esc(t.coachP)}</p></div>
  <div class="chips rv">${x.coachChips.map((s) => `<span>${esc(s)}</span>`).join('')}</div>
</div></section>

<section><div class="wrap">
  ${kick('08', x.k8)}
  <h2 class="rv">${esc(t.faqH)}</h2>
  <div class="faq">${t.faq.map((q) => `<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('')}</div>
  <p class="pnote" style="margin-top:16px"><a href="${appLink(lang)}">Elite Hockey Drills app →</a></p>
</div></section>

<section class="final"><div class="wrap">
  <h2 class="rv">${esc(t.finalH)}</h2>
  <p class="sub rv" data-xmas>${esc(fill(x.finalP, { regular: p.rl }))}</p>
  ${cd('mid')}
  ${buy('final')}
  ${trust}
  <p class="pnote">🔒 ${esc(t.secure)}</p>
</div></section>
</main>
<footer class="wrap" id="lang">
  <div>${esc(t.langs)}: ${langNav}</div>
  <div><a href="${homeLink(lang)}">elitehockeydrills.com</a> · <a href="mailto:elitehockeydrills@gmail.com">elitehockeydrills@gmail.com</a> · <a href="${lang === 'en' ? '/terms.html' : `/${lang}/terms.html`}">Terms</a> · <a href="${lang === 'en' ? '/privacy.html' : `/${lang}/privacy.html`}">Privacy</a></div>
  <div>© Elite Hockey Drills</div>
</footer>
<div class="bar" id="bar"><div class="cdl" data-xmas><span>${esc(x.cdTitle)}</span> <span data-cdl></span></div>${buy('bar')}</div>
<div class="modal" id="vm" role="dialog" aria-modal="true" aria-label="${esc(g.w.watch)}"><div class="mbox"><button class="mx" id="vmx" type="button" aria-label="${esc(g.w.close)}">×</button><video id="vmv" playsinline muted loop controls preload="none"></video><div class="mt"><b id="vmt"></b><span class="ds" id="vmd"></span><p id="vmp"></p></div></div></div>
<script>(${client.toString()})(${js(data)});</script>
</body>
</html>`;
}

// ---------------------------------------------------------------------------------------------
// The script of the page. It is written here as a normal function (so Node checks its syntax) and
// printed into the page as text; it runs in the browser with D = the data built above.
// ---------------------------------------------------------------------------------------------
/* eslint-disable */
function client(D) {
  var doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ev = function (n, o) { try { var p = { page_lang: D.L }; for (var k in (o || {})) p[k] = o[k]; gtag('event', n, p); } catch (e) {} };
  var q = new URLSearchParams(location.search);
  var src = (q.get('src') || (doc.referrer.indexOf('instagram') > -1 ? 'ig' : 'site')).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'site';
  // One anonymous count of this page being opened, by language and link tag (no cookie, nothing
  // about the visitor): netlify/functions/breakaway-hit.mjs. Coming back from the payment page
  // (back=1, pay=failed) is not a new visit.
  try {
    if (!q.get('back') && !q.get('pay')) {
      var hit = JSON.stringify({ lang: D.L, src: src });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/breakaway-hit', hit);
      else fetch('/api/breakaway-hit', { method: 'POST', body: hit, keepalive: true });
    }
  } catch (e) {}
  var now = Date.now(), xmas = now < D.END, price = xmas ? D.P.x : D.P.r;
  var fill = function (s, v) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return v[k] == null ? '' : v[k]; }); };
  var seen = {};
  var touch = function (what) { if (seen[what]) return; seen[what] = 1; ev('breakaway_interact', { what: what, link_source: src }); };

  // ----- price, payment links, analytics (same events as before) -----
  $$('[data-cta]').forEach(function (s) { s.textContent = D.cta.replace('{price}', price.replace(/ /g, '\u00a0')).replace(' — ', ' —\u00a0'); });
  if (!xmas) {
    $$('[data-xmas]').forEach(function (e) { e.hidden = true; e.style.display = 'none'; });
    $$('[data-price]').forEach(function (e) { e.textContent = D.P.r; });
    $$('[data-per]').forEach(function (e) { e.textContent = fill(D.perT, { per: D.per.r }); });
  }
  if (q.get('pay') === 'failed') { $('#payfail').hidden = false; ev('breakaway_pay_failed', { link_source: src }); }
  ev('view_item', { currency: D.cur, value: parseFloat(price.replace(/[^0-9,.]/g, '').replace(',', '.')) || 0, items: [{ item_id: 'breakaway', item_name: 'BREAKAWAY' }], link_source: src });
  ev('breakaway_page_view', { link_source: src });
  $$('[data-buy]').forEach(function (a) {
    a.href = '/api/breakaway-checkout?lang=' + D.L + '&src=' + encodeURIComponent(src) + '&place=' + encodeURIComponent(a.getAttribute('data-buy') || '');
    // A press made by hand marks itself (tap=1). A search robot that only follows the link does
    // not, so the owner's morning summary can tell people from robots.
    var tap = function () { if (a.href.indexOf('&tap=1') < 0) a.href += '&tap=1'; };
    ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'].forEach(function (n) { a.addEventListener(n, tap); });
    a.addEventListener('click', function () {
      ev('begin_checkout', { currency: D.cur, items: [{ item_id: 'breakaway', item_name: 'BREAKAWAY' }], link_source: src });
      ev('breakaway_buy_click', { place: a.getAttribute('data-buy'), link_source: src });
    });
  });

  // ----- countdown to the end of the Christmas price -----
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  var cdBoxes = $$('[data-cd]'), cdLines = $$('[data-cdl]');
  function tick() {
    var ms = D.END - Date.now();
    if (ms <= 0) { if (xmas) location.reload(); return; }
    var s = Math.floor(ms / 1000), v = [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60];
    cdBoxes.forEach(function (b) { $$('[data-u]', b).forEach(function (e) { var i = +e.getAttribute('data-u'); var txt = i ? two(v[i]) : String(v[i]); if (e.textContent !== txt) e.textContent = txt; }); });
    var line = v[0] + ' ' + D.cdu[0] + ' ' + two(v[1]) + ':' + two(v[2]) + ':' + two(v[3]);
    cdLines.forEach(function (e) { e.textContent = line; });
  }
  if (xmas) { tick(); setInterval(tick, 1000); }

  // ----- sticky buy bars, the thin progress line, things that fade in -----
  var bar = $('#bar'), stick = $('#stick'), heroBtn = $('.hero .btn'), prog = $('#prog');
  if ('IntersectionObserver' in window && heroBtn) {
    new IntersectionObserver(function (e) { var on = !e[0].isIntersecting && e[0].boundingClientRect.top < 0; bar.classList.toggle('on', on); stick.classList.toggle('on', on); }).observe(heroBtn);
  }
  var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
  var scrolling = false;
  addEventListener('scroll', function () {
    if (scrolling) return; scrolling = true;
    raf(function () { scrolling = false; var h = doc.documentElement.scrollHeight - innerHeight; prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; });
  }, { passive: true });
  var onSee = function (els, fn, opt) {
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { fn(e); }); return; }
    var io = new IntersectionObserver(function (list) { list.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); fn(x.target); } }); }, opt || { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
  };
  onSee($$('.rv'), function (e) { e.classList.add('in'); });
  onSee($$('.stats b'), function (e) {
    var to = +e.getAttribute('data-n'); if (calm) return;
    var t0 = performance.now();
    (function step(t) { var k = Math.min(1, (t - t0) / 900); e.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) raf(step); })(t0);
  });

  // ----- hero: the video and a little snow -----
  var hv = $('#hv'), saver = navigator.connection && navigator.connection.saveData;
  if (hv && !calm && !saver) {
    hv.src = '/assets/breakaway/' + (innerWidth < 700 ? 'hero-640.mp4' : 'hero.mp4');
    hv.addEventListener('playing', function () { hv.classList.add('on'); });
    var pr = hv.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  var snow = $('#snow');
  if (snow && !calm && snow.getContext) {
    var cx = snow.getContext('2d'), flakes = [], sw = 0, sh = 0, snowOn = true;
    var size = function () { var r = snow.getBoundingClientRect(); sw = snow.width = Math.round(r.width); sh = snow.height = Math.round(r.height); };
    size(); addEventListener('resize', size);
    for (var i = 0; i < (innerWidth < 700 ? 34 : 70); i++) flakes.push({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 1.8, v: .02 + Math.random() * .05, d: Math.random() * 6.28 });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { snowOn = e[0].isIntersecting; if (snowOn) raf(fall); }).observe(snow);
    var last = 0;
    function fall(t) {
      if (!snowOn) return;
      var dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
      cx.clearRect(0, 0, sw, sh); cx.fillStyle = 'rgba(255,255,255,.75)';
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i]; f.y += f.v * dt * 1.6; f.d += dt; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
        cx.globalAlpha = .25 + f.r / 4; cx.beginPath(); cx.arc((f.x + Math.sin(f.d) * .012) * sw, f.y * sh, f.r, 0, 6.28); cx.fill();
      }
      raf(fall);
    }
    raf(fall);
  }
  // phones and the gift card lean towards the mouse (desktop only)
  if (!calm && matchMedia('(hover:hover)').matches) {
    $$('[data-tilt]').forEach(function (el) {
      var base = +el.getAttribute('data-tilt');
      el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5; el.style.transform = 'perspective(900px) rotateY(' + (dx * 14) + 'deg) rotateX(' + (-dy * 10) + 'deg) rotate(' + base * .4 + 'deg)'; });
      el.addEventListener('pointerleave', function () { el.style.transform = 'rotate(' + base + 'deg)'; });
    });
  }

  // ----- 01 the gap: two lines that pull apart over six weeks -----
  (function () {
    var svg = $('#gapsvg'), rng = $('#gaprng'), stepEl = $('#gapstep'), capT = $('#capthem'), capY = $('#capyou');
    if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg', YOU = [.60, .49, .37, .28, .19, .11, .03], THEM = [.60, .72, .86, .83, .76, .68, .60];
    var W = 0, H = 0, P = 0, user = false, shown = -1, parts = {};
    var el = function (n, a, txt) { var e = doc.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
    var X = function (i) { return 16 + (W - 32) * i / 6; }, Y = function (f) { return 44 + (H - 78) * f; };
    var at = function (arr, p) { var i = Math.min(5, Math.floor(p)), k = p - i; return arr[i] + (arr[i + 1] - arr[i]) * k; };
    function build() {
      W = svg.clientWidth || 320; H = W < 560 ? 230 : 300;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.style.height = H + 'px';
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var cols = ['226,87,76', '232,183,119', '93,180,229'];
      for (var b = 0; b < 3; b++) {
        svg.appendChild(el('rect', { x: X(b * 2), y: 22, width: X(2) - X(0), height: H - 50, fill: 'rgba(' + cols[b] + ',.05)' }));
        svg.appendChild(el('text', { x: X(b * 2) + 6, y: 16, fill: 'rgba(' + cols[b] + ',.9)', 'font-size': 10, 'font-weight': 800, 'letter-spacing': '.08em', 'font-family': 'Inter Tight,sans-serif' }, D.ph[b]));
      }
      for (var i = 0; i < 7; i++) {
        svg.appendChild(el('line', { x1: X(i), x2: X(i), y1: 22, y2: H - 28, stroke: '#22222b', 'stroke-dasharray': '2 5' }));
        if (i < 6) svg.appendChild(el('text', { x: X(i + .5), y: H - 10, fill: '#5A5F6B', 'font-size': 10.5, 'font-weight': 700, 'text-anchor': 'middle', 'font-family': 'Inter Tight,sans-serif' }, D.w.week.charAt(0).toUpperCase() + (i + 1)));
      }
      parts.fill = svg.appendChild(el('polygon', { fill: 'rgba(226,87,76,.16)' }));
      parts.them = svg.appendChild(el('polyline', { fill: 'none', stroke: '#7b808c', 'stroke-width': 3, 'stroke-dasharray': '7 6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      parts.you = svg.appendChild(el('polyline', { fill: 'none', stroke: '#E2574C', 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'filter:drop-shadow(0 0 8px rgba(226,87,76,.7))' }));
      parts.gapLine = svg.appendChild(el('line', { stroke: '#E8B777', 'stroke-width': 1.5, 'stroke-dasharray': '3 4', opacity: 0 }));
      parts.gapTxt = svg.appendChild(el('text', { fill: '#E8B777', 'font-size': 12, 'font-weight': 800, 'letter-spacing': '.12em', 'text-anchor': 'end', 'font-family': 'Inter Tight,sans-serif', opacity: 0 }, D.lbl[2].toUpperCase()));
      parts.dT = svg.appendChild(el('circle', { r: 6, fill: '#0B0B10', stroke: '#9DA2AC', 'stroke-width': 3 }));
      parts.dY = svg.appendChild(el('circle', { r: 7.5, fill: '#fff', stroke: '#E2574C', 'stroke-width': 4 }));
      parts.tY = svg.appendChild(el('text', { fill: '#fff', 'font-size': 12.5, 'font-weight': 800, 'letter-spacing': '.1em', 'font-family': 'Inter Tight,sans-serif' }, D.lbl[0].toUpperCase()));
      parts.tT = svg.appendChild(el('text', { fill: '#9DA2AC', 'font-size': 12.5, 'font-weight': 800, 'letter-spacing': '.1em', 'font-family': 'Inter Tight,sans-serif' }, D.lbl[1].toUpperCase()));
      draw(P);
    }
    function pts(arr, p) { var out = []; for (var i = 0; i <= Math.floor(p); i++) out.push([X(i), Y(arr[i])]); if (p % 1) out.push([X(p), Y(at(arr, p))]); return out; }
    function draw(p) {
      P = p;
      var a = pts(YOU, p), b = pts(THEM, p), s = function (l) { return l.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '); };
      parts.you.setAttribute('points', s(a)); parts.them.setAttribute('points', s(b));
      parts.fill.setAttribute('points', s(a.concat(b.slice().reverse())));
      var ey = a[a.length - 1], et = b[b.length - 1], right = p > 4.2;
      parts.dY.setAttribute('cx', ey[0]); parts.dY.setAttribute('cy', ey[1]); parts.dT.setAttribute('cx', et[0]); parts.dT.setAttribute('cy', et[1]);
      var place = function (t, pt, up) { t.setAttribute('x', pt[0] + (right ? -12 : 12)); t.setAttribute('y', pt[1] + (up ? -12 : (right ? 34 : 22))); t.setAttribute('text-anchor', right ? 'end' : 'start'); };
      place(parts.tY, ey, true); place(parts.tT, et, false);
      var g = Math.max(0, Math.min(1, (p - 4.6) / 1.2));
      parts.gapLine.setAttribute('x1', ey[0]); parts.gapLine.setAttribute('x2', ey[0]); parts.gapLine.setAttribute('y1', ey[1] + 12); parts.gapLine.setAttribute('y2', et[1] - 10); parts.gapLine.setAttribute('opacity', g);
      parts.gapTxt.setAttribute('x', ey[0] - 10); parts.gapTxt.setAttribute('y', (ey[1] + et[1]) / 2 + 4); parts.gapTxt.setAttribute('opacity', g);
      var st = Math.round(p);
      if (st !== shown) { shown = st; stepEl.textContent = D.steps[st].t; capT.textContent = D.steps[st].them; capY.textContent = D.steps[st].you; }
      rng.style.setProperty('--f', (p / 6 * 100) + '%');
    }
    var anim = 0;
    function glide(to, ms) {
      var from = P, t0 = performance.now(), id = ++anim;
      (function step(t) { if (id !== anim) return; var k = Math.min(1, (t - t0) / ms); var p = from + (to - from) * k; draw(p); rng.value = Math.round(p * 100); if (k < 1) raf(step); })(t0);
    }
    rng.addEventListener('input', function () { user = true; anim++; draw(rng.value / 100); touch('gap'); });
    rng.addEventListener('change', function () { glide(Math.round(rng.value / 100), 180); });
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (n) { rng.addEventListener(n, function () { user = true; anim++; }, { passive: true }); });
    build();
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if ((svg.clientWidth || 320) !== W) build(); }, 150); });
    onSee([$('#gapc')], function () { if (!user) { if (calm) { draw(6); rng.value = 600; } else glide(6, 5600); } }, { threshold: .45 });
  })();

  // ----- 02 the plan: your own 42 days -----
  (function () {
    var grid = $('#calgrid'), inp = $('#calstart'), det = $('#caldet'), late = $('#callate');
    if (!grid) return;
    var day = 864e5, sel = 0, start;
    var iso = function (d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
    var add = function (d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); };
    var F = function (o) { try { return new Intl.DateTimeFormat(D.loc, o); } catch (e) { return new Intl.DateTimeFormat('en-GB', o); } };
    var fShort = F({ weekday: 'short', day: 'numeric', month: 'short' }), fLong = F({ weekday: 'long', day: 'numeric', month: 'long' }), fWd = F({ weekday: 'short' }), fMo = F({ month: 'short' }), fDm = F({ day: 'numeric', month: 'long' });
    var today = new Date(); today = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
    inp.value = iso(today); inp.min = iso(today);
    function show(i) {
      sel = i; $$('button', grid).forEach(function (b, k) { b.classList.toggle('on', k === i); });
      var d = add(start, i), info = D.days[i], head = D.w.day + ' ' + (i + 1) + ' · ' + fLong.format(d), html;
      var e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
      if (info && info.r) { html = '<small>' + e(head) + '</small><b>' + e(D.w.retest) + '</b><p>' + e(D.cal.retestP) + '</p>'; det.style.borderLeftColor = '#E8B777'; }
      else if (info) {
        var s = D.ses[info.s], mm = i === 0 && s.mt ? s.mt : s.m.map(function (r) { return r[(info.w - 1) % 2]; });
        var lo = Math.min.apply(null, mm), hi = Math.max.apply(null, mm), mins = (lo === hi ? lo : lo + '–' + hi) + ' ' + D.w.min;
        html = '<small>' + e(head) + '</small><b>' + e(s.t) + '</b><p>' + e(D.w.week + ' ' + info.w + ' · ' + D.w.session + ' ' + info.n + ' · ' + mins) + '<br>' + e(s.f) + (i === 0 ? ' ' + e(D.cal.plus) : '') + '</p>';
        det.style.borderLeftColor = ['#E2574C', '#E8B777', '#5DB4E5'][info.p];
      } else { html = '<small>' + e(head) + '</small><b>' + e(D.cal.rest) + '</b><p>' + e(D.cal.restP) + '</p>'; det.style.borderLeftColor = '#33333f'; }
      det.innerHTML = html;
    }
    function render() {
      var v = (inp.value || '').split('-'); start = v.length === 3 ? new Date(+v[0], +v[1] - 1, +v[2], 12) : today;
      if (isNaN(start)) start = today;
      var h = '';
      for (var c = 0; c < 7; c++) h += '<div class="hd">' + fWd.format(add(start, c)) + '</div>';
      for (var i = 0; i < 42; i++) {
        var d = add(start, i), info = D.days[i];
        var cls = info ? (info.r ? 'rt' : 's p' + info.p) : '';
        h += '<button type="button" class="' + cls + '" style="--i:' + i + '" data-i="' + i + '" aria-label="' + D.w.day + ' ' + (i + 1) + '">' + (i === 0 || d.getDate() === 1 ? '<u>' + fMo.format(d) + '</u>' : '') + d.getDate() + '<i></i></button>';
      }
      grid.innerHTML = h;
      $('#cal1').textContent = fShort.format(start); $('#cal42').textContent = fShort.format(add(start, 41));
      var jan1 = new Date(2027, 0, 1, 12);
      if (late && xmas && start < jan1) { late.textContent = fill(D.cal.late, { end: fDm.format(add(jan1, 41)), regular: D.P.r }); late.hidden = false; } else if (late) late.hidden = true;
      show(Math.min(sel, 41));
    }
    grid.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('button') : null; if (b) { show(+b.getAttribute('data-i')); touch('calendar_day'); } });
    inp.addEventListener('change', function () { sel = 0; render(); touch('calendar_start'); });
    render();
  })();

  // ----- 03 the shift: one real shift, with a clock -----
  (function () {
    var box = $('#shbox'), btn = $('#shbtn'), num = $('#shnum'), mv = $('#shmv'), ring = $('#shring'), vids = $$('#shbox [data-shv]'), res = $('#shres'), tease = $('#shtease');
    if (!box) return;
    var lv = 1, run = 0, C = 339.3, AC = null;
    var beep = function (f, d) {
      try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; o.connect(g); g.connect(AC.destination); var t = AC.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.start(t); o.stop(t + d + .03); } catch (e) {}
    };
    var buzz = function (p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
    var hush = function () { vids.forEach(function (v) { try { v.pause(); } catch (e) {} }); };
    function clip(k) {
      vids.forEach(function (v, j) {
        v.hidden = j !== k;
        if (j !== k) { try { v.pause(); } catch (e) {} return; }
        try { v.currentTime = 0; } catch (e) {}
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
      });
    }
    function idle() { run = 0; box.classList.remove('live'); num.textContent = D.sh.secs[lv]; mv.textContent = ''; ring.style.strokeDashoffset = 0; btn.textContent = D.sh.go; tease.textContent = fill(D.sh.tease, { s: D.sh.secs[lv], n: D.sh.wk1[lv] }); hush(); vids.forEach(function (v, j) { v.hidden = j !== 0; }); }
    function done() {
      run = 0; box.classList.remove('live'); num.textContent = '0'; mv.textContent = ''; btn.textContent = D.sh.again; beep(1320, .5); buzz([120, 60, 120, 60, 300]);
      $('#shresp').textContent = fill(D.sh.doneP, { n: D.sh.wk1[lv], n2: D.sh.wk2[lv], rest: D.sh.rest[lv] });
      res.hidden = false; hush();
      ev('breakaway_interact', { what: 'shift_done', level: lv, link_source: src });
    }
    function go() {
      var id = ++run, total = D.sh.secs[lv], count = 3, seg = -1;
      res.hidden = true; box.classList.add('live'); btn.textContent = D.sh.stop; mv.textContent = D.sh.ready; num.textContent = count; beep(660, .12);
      vids.forEach(function (v, k) { if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = D.sh.vs[k]; if (k) v.load(); } });
      clip(0);
      touch('shift_start');
      var pre = setInterval(function () {
        if (id !== run) { clearInterval(pre); return; }
        count--;
        if (count > 0) { num.textContent = count; beep(660, .12); return; }
        clearInterval(pre); beep(990, .35); buzz(200);
        var t0 = performance.now();
        (function step(t) {
          if (id !== run) return;
          var el = (t - t0) / 1000, left = total - el;
          if (left <= 0) { ring.style.strokeDashoffset = C; done(); return; }
          var sgm = el < 10 ? 0 : el < 20 ? 1 : 2;
          if (sgm !== seg) { seg = sgm; mv.textContent = el < .6 ? D.sh.goWord + ' · ' + D.sh.moves[0] : D.sh.moves[sgm]; if (sgm) { beep(880, .2); buzz(120); clip(sgm); } }
          else if (seg === 0 && el > 1.2 && mv.textContent !== D.sh.moves[0]) mv.textContent = D.sh.moves[0];
          num.textContent = Math.ceil(left); ring.style.strokeDashoffset = (C * el / total).toFixed(1);
          raf(step);
        })(t0);
      }, 800);
    }
    btn.addEventListener('click', function () { if (run) idle(); else go(); });
    $$('#shlv button').forEach(function (b) { b.addEventListener('click', function () { lv = +b.getAttribute('data-lv'); $$('#shlv button').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); res.hidden = true; idle(); touch('shift_level'); }); });
    idle();
  })();

  // ----- 04 look inside: levels change the numbers; a tap plays the video -----
  var modal = $('#vm'), mv2 = $('#vmv');
  function play(title, dose, note, url) {
    $('#vmt').textContent = title; $('#vmd').textContent = dose || ''; $('#vmp').textContent = note || '';
    mv2.onerror = function () { if (mv2.src.indexOf('/fast/') > -1) { mv2.src = mv2.src.replace('/fast/', '/'); mv2.play(); } };
    mv2.src = url; modal.classList.add('on'); var pr = mv2.play(); if (pr && pr.catch) pr.catch(function () {});
    ev('breakaway_interact', { what: 'video', video: title, link_source: src });
  }
  function shut() { modal.classList.remove('on'); try { mv2.pause(); } catch (e) {} mv2.removeAttribute('src'); mv2.load(); }
  $('#vmx').addEventListener('click', shut);
  modal.addEventListener('click', function (e) { if (e.target === modal) shut(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  var inLv = 1;
  $$('#inlv button').forEach(function (b) {
    b.addEventListener('click', function () {
      inLv = +b.getAttribute('data-lv'); $$('#inlv button').forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
      $$('[data-dose]').forEach(function (e) { e.textContent = D.s1.open[+e.getAttribute('data-dose')].d[inLv]; });
      $$('[data-note]').forEach(function (e) { e.textContent = D.s1.open[+e.getAttribute('data-note')].note[inLv]; });
      var im = $('#inmin'); if (im) im.textContent = D.ses[0].mt[inLv];
      $$('#inlocked .lck span').forEach(function (e, i) { e.textContent = D.s1.locked[inLv][i]; });
      touch('inside_level');
    });
  });
  $$('[data-ex]').forEach(function (b) { b.addEventListener('click', function () { var e = D.s1.open[+b.getAttribute('data-ex')]; play(e.n, e.d[inLv], e.note[inLv], e.v); }); });
  $$('[data-test]').forEach(function (b) { b.addEventListener('click', function () { var t = D.tests[+b.getAttribute('data-test')]; play(t.n, '', '', t.v); }); });

  // ----- 05 the test card counts the change, like the one in the program -----
  $$('.tc-row[data-row]').forEach(function (row) {
    var t = D.tests[+row.getAttribute('data-row')], a = $$('input', row), out = $('.chg', row);
    var calc = function () {
      var x = parseFloat(String(a[0].value).replace(',', '.')), y = parseFloat(String(a[1].value).replace(',', '.'));
      if (a[1].value !== '') { a[1].classList.remove('d42'); var em = $('#tcempty'); if (em) em.hidden = true; }
      if (!(x > 0) || !(y > 0)) { out.textContent = '–'; out.className = 'chg'; return; }
      var pc = (y - x) / x * 100, good = t.better === 'down' ? pc < 0 : pc > 0;
      out.textContent = (pc > 0 ? '+' : '') + pc.toFixed(1) + '%'; out.className = 'chg ' + (pc === 0 ? '' : good ? 'up' : 'dn');
      touch('testcard');
    };
    a.forEach(function (i) { i.addEventListener('input', calc); });
  });

  // ----- 05 the free Day 1 test by email: netlify/functions/breakaway-test.mjs -----
  (function () {
    var f = $('#t1'); if (!f) return;
    var inp = $('input[type=email]', f), btn = $('button', f), msg = $('#t1msg'), ok = $('#t1ok'), busy = false;
    var say = function (s) { msg.textContent = s; msg.hidden = false; };
    inp.addEventListener('focus', function () { touch('test_form'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return;
      var v = String(inp.value || '').trim();
      msg.hidden = true;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { say(D.t1.bad); inp.focus(); return; }
      busy = true; btn.disabled = true;
      fetch('/api/breakaway-test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: v, lang: D.L, src: src, tz: -new Date().getTimezoneOffset(), hp: $('input[name=website]', f).value }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j && j.ok) { f.classList.add('done'); ok.hidden = false; ev('breakaway_test_signup', { link_source: src }); return; }
          say(j && j.why === 'email' ? D.t1.bad : D.t1.err);
        })
        .catch(function () { say(D.t1.err); })
        .then(function () { busy = false; btn.disabled = false; });
    });
  })();

  // ----- gift: the name on the card, and the days left -----
  var gname = $('#gname'), gto = $('#gto');
  if (gname) gname.addEventListener('input', function () { gto.textContent = gname.value; touch('gift_name'); });
  var gx = $('#gxmas');
  if (gx) {
    var n0 = new Date(), dd = Math.round((new Date(D.gift.d[0], D.gift.d[1], D.gift.d[2], 12) - new Date(n0.getFullYear(), n0.getMonth(), n0.getDate(), 12)) / 864e5);
    if (dd >= 1) { gx.textContent = dd === 1 ? D.gift.t1 : fill(D.gift.t, { days: dd }); gx.hidden = false; }
  }
}
