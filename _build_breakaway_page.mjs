// _build_breakaway_page.mjs — BREAKAWAY sales page (Dec 2026), six languages.
// Builds breakaway.html and cs|sv|de|fi|ru/breakaway.html (served at /breakaway, /<lang>/breakaway).
// The page itself is in _breakaway_page.mjs. ALL TEXTS live in netlify/lib/breakaway-i18n/<lang>.mjs
// (+ page/<lang>.mjs for the interactive parts) and THE PRICE in netlify/lib/breakaway.mjs
// (the payment, the thanks page and the email read the same files). Change them there, run this again.
//   node _build_breakaway_page.mjs           all six (refuses a language that is not translated yet)
//   node _build_breakaway_page.mjs en        only English
//   node _build_breakaway_page.mjs --links   also: hero link + menu link + footer link on the six homepages, sitemap
// Pictures (phone screenshots, Stripe and share images): node _breakaway/shots.mjs (private folder).
import fs from 'node:fs';
import { T, LANGS, PRICE, XMAS_END, salesPath } from './netlify/lib/breakaway.mjs';
import { page } from './_breakaway_page.mjs'; // the sales page itself (interactive version)

const NAMES = { en: 'English', cs: 'Čeština', sv: 'Svenska', de: 'Deutsch', fi: 'Suomi', ru: 'Русский' };
const homeLink = (l) => (l === 'en' ? '/' : `/${l}/`);
const appLink = (l) => (l === 'en' ? '/app?src=breakaway' : `/${l}/app.html?src=breakaway`);
const esc = (s) => String(s).replace(/&(?!(nbsp|amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// Homepage FAQ (see band()): q = question, a = answer, link = link text, refund = [old, new] part of the money-back answer.
const HOME_FAQ = {
  en: { q: 'Is BREAKAWAY part of the app?', a: 'No. BREAKAWAY is a separate 6-week off-ice program for the Christmas break, ages 12+. You buy it once and it opens in your browser, so you need no app and no subscription. The app is your personal program for the whole year.', link: 'See BREAKAWAY', refund: ['The one-time $79 programs have a 30-day', 'The one-time $79 programs and BREAKAWAY have a 30-day'] },
  cs: { q: 'Je BREAKAWAY součástí aplikace?', a: 'Ne. BREAKAWAY je samostatný 6týdenní program suché přípravy na vánoční pauzu, od 12&nbsp;let, v&nbsp;češtině. Koupíš ho jednou a&nbsp;otevřeš v&nbsp;prohlížeči, takže nepotřebuješ aplikaci ani předplatné. Aplikace je tvůj osobní program na celý rok.', link: 'Zobrazit BREAKAWAY', refund: ['Na jednorázové programy za 79&nbsp;USD platí', 'Na jednorázové programy za 79&nbsp;USD a&nbsp;na BREAKAWAY platí'] },
  sv: { q: 'Ingår BREAKAWAY i appen?', a: 'Nej. BREAKAWAY är ett eget 6-veckorsprogram med barmarksträning för jullovet, från 12&nbsp;år, på svenska. Du köper det en gång och det öppnas i webbläsaren, så du behöver varken appen eller ett abonnemang. Appen är ditt personliga program för hela året.', link: 'Se BREAKAWAY', refund: ['Engångsprogrammen för 79&nbsp;USD har', 'Engångsprogrammen för 79&nbsp;USD och BREAKAWAY har'] },
  de: { q: 'Gehört BREAKAWAY zur App?', a: 'Nein. BREAKAWAY ist ein eigenes 6-Wochen-Programm mit Off-Ice-Training für die Weihnachtspause, ab 12&nbsp;Jahren, auf Deutsch. Du kaufst es einmal und es öffnet sich im Browser, du brauchst also weder die App noch ein Abo. Die App ist dein persönliches Programm fürs ganze Jahr.', link: 'BREAKAWAY ansehen', refund: ['Für die einmaligen Programme für 79&nbsp;USD gilt', 'Für die einmaligen Programme für 79&nbsp;USD und für BREAKAWAY gilt'] },
  fi: { q: 'Kuuluuko BREAKAWAY sovellukseen?', a: 'Ei. BREAKAWAY on erillinen 6 viikon oheisharjoitteluohjelma joululomalle, ikä 12+, suomeksi. Ostat sen kerran ja se aukeaa selaimessa, joten et tarvitse sovellusta etkä tilausta. Sovellus on henkilökohtainen ohjelmasi koko vuodeksi.', link: 'Katso BREAKAWAY', refund: ['Kertamaksullisilla 79&nbsp;USD:n ohjelmilla on', 'Kertamaksullisilla 79&nbsp;USD:n ohjelmilla ja BREAKAWAY-ohjelmalla on'] },
  ru: { q: 'BREAKAWAY — это часть приложения?', a: 'Нет. BREAKAWAY — отдельная 6-недельная программа тренировок вне льда на новогодние каникулы, от 12&nbsp;лет, на русском. Покупаешь один раз, и она открывается в браузере: ни приложение, ни подписка не нужны. Приложение — это твоя личная программа на весь год.', link: 'Смотреть BREAKAWAY', refund: ['На разовые программы за $79 действует', 'На разовые программы за $79 и на BREAKAWAY действует'] },
};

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
    // a press made by hand marks itself (tap=1); a search robot that only follows the link does not
    const tapJs = `<script>(function(){document.querySelectorAll('a.bk-buy').forEach(function(a){var m=function(){if(a.href.indexOf('tap=1')<0)a.href+='&tap=1';};['pointerdown','touchstart','mousedown','keydown','click'].forEach(function(n){a.addEventListener(n,m);});});})();</script>`;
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
      '.bk-what{margin-top:14px;color:#fff;font-size:16px;line-height:1.5;max-width:52ch}',
      '.bk-price{margin-top:12px;color:#9DA2AC;font-size:14.5px;max-width:52ch}',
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
      '.bk-card .bk-line{margin-top:10px;font-size:14px;line-height:1.45;color:#CFD2D8;max-width:46ch}',
      '.bk-card .pr{text-align:right}.bk-card .pr b{display:block;font-size:28px;font-weight:800;color:#fff}.bk-card .pr small{display:block;font-size:12px;color:#9DA2AC;max-width:22ch}',
      '@media(max-width:560px){.bk-card{grid-template-columns:1fr}.bk-card .pr{text-align:left}}',
      '</style>',
      '<div class="wrap"><div class="bk-grid">',
      '<div>',
      `<div class="bk-kick">🎄 ${esc(t.kicker)}</div>`,
      '<div class="bk-word" aria-hidden="true">BREAK<span>AWAY</span></div>',
      `<h2 class="display bk-h">${esc(t.h1a)}<b>${esc(t.h1b)}</b></h2>`,
      `<p class="bk-what">${esc(t.bandWhat)}</p>`,
      `<p class="bk-price" data-bk-xmas>${esc(fill(t.priceUnder, { regular: p.rl }))}</p>`,
      `<div class="bk-ctas"><a class="bk-buy" rel="nofollow" href="${buyHref}" data-place="home_band_buy"><span data-bk-cta>${esc(fill(t.cta, { price: p.xl }))}</span> <span aria-hidden="true">&rarr;</span></a><a class="bk-more" href="${sp}?src=home_band" data-place="home_band_more">${esc(t.insideH)} &rarr;</a></div>`,
      `<p class="bk-gift">${esc(t.giftLine)}</p>`,
      '</div>',
      `<a class="bk-shot" href="${sp}?src=home_band" data-place="home_band_phone"><img src="/assets/breakaway/phone-${lang}.webp" alt="${esc(t.insideAlt)}" width="780" height="1688" loading="lazy" decoding="async" /></a>`,
      '</div></div>',
      swap,
      tapJs,
      '</section>',
      '<!-- BK-BAND end -->',
    ].join(nl);
    const cardHtml = [
      '<!-- BK-CARD start -->',
      `<a class="bk-card" href="${sp}?src=home_programs" data-place="home_programs_breakaway"><div><div class="bk-kick">🎄 ${esc(t.kicker)}</div><div class="bk-word" aria-hidden="true">BREAK<span>AWAY</span></div><div class="bk-line">${esc(t.cardLine)}</div></div><div class="pr"><b data-bk-p>${esc(p.xl)}</b><small data-bk-xmas>${esc(fill(t.priceUnder, { regular: p.rl }))}</small></div></a>`,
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
    // The homepage question "Is BREAKAWAY part of the app?", right after the "app or $79 program" one,
    // and BREAKAWAY named in the money-back answer. The homepage says "you" the informal way in every
    // language, so these texts live here (HOME_FAQ), not in the sales page files.
    const hf = HOME_FAQ[lang];
    const faqHtml = [
      '<!-- BK-FAQ start -->',
      '<div class="faq-item">',
      `  <button class="faq-q" onclick="toggleFaq(this)" aria-expanded="false">${hf.q}<span class="ic"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span></button>`,
      `  <div class="faq-a"><div class="faq-a-in">${hf.a} <a href="${sp}?src=home_faq" data-place="home_faq_breakaway">${hf.link} &rarr;</a></div></div>`,
      '</div>',
      '<!-- BK-FAQ end -->',
    ];
    const faqRe = /([ \t]*)<!-- BK-FAQ start -->[\s\S]*?<!-- BK-FAQ end -->\r?\n/;
    const put = (ind) => faqHtml.map((l) => ind + l).join(nl) + nl;
    if (faqRe.test(html)) html = html.replace(faqRe, (m, ind) => put(ind));
    else {
      const at = /([ \t]*)<div class="faq-item">\r?\n[ \t]*<button class="faq-q"[^>]*>[^<]*79[^<]*<span[\s\S]*?<\/div><\/div>\r?\n[ \t]*<\/div>\r?\n/;
      if (!at.test(html)) { console.error('NO "app or $79 program" question in', file); process.exitCode = 1; continue; }
      html = html.replace(at, (all, ind) => all + put(ind));
    }
    if (!html.includes(hf.refund[1])) {
      if (!html.includes(hf.refund[0])) { console.error('NO money-back sentence in', file); process.exitCode = 1; continue; }
      html = html.replace(hf.refund[0], () => hf.refund[1]);
    }
    fs.writeFileSync(file, html);
    console.log('BREAKAWAY band + programs card + question in', file);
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
