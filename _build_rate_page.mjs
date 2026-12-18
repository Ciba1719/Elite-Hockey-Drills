// _build_rate_page.mjs — builds the /rate smart link (rate.html + cs/sv/de/fi/ru/rate.html).
// iPhone/iPad -> App Store "write a review" sheet; Android -> the Play listing (stars sit under "Rate this app").
// Use /rate?src=<name> in stories, emails and DMs so taps stay countable (GA event rate_redirect).
// Run: node _build_rate_page.mjs
import fs from 'node:fs';

const IOS = 'https://apps.apple.com/app/id6787257275?action=write-review';
const PLAY = 'https://play.google.com/store/apps/details?id=com.elitehockeydrills.training';
const LANGS = ['en', 'cs', 'sv', 'de', 'fi', 'ru'];
const T = {
  en: { title: 'Rate the app', h1: 'Rate the app', p: 'Using Elite Hockey Drills? A quick star rating helps other hockey families find it. It takes 10 seconds.', ios: 'Rate on the App Store', android: 'Rate on Google Play', openIos: 'Opening the App Store…', openAndroid: 'Opening Google Play…', small: 'Not using the app yet? Get it here' },
  cs: { title: 'Ohodnoť aplikaci', h1: 'Ohodnoť aplikaci', p: 'Používáš Elite Hockey Drills? Rychlé hodnocení hvězdičkami pomůže dalším hokejovým rodinám ji najít. Zabere to 10 vteřin.', ios: 'Ohodnotit v App Store', android: 'Ohodnotit na Google Play', openIos: 'Otevírám App Store…', openAndroid: 'Otevírám Google Play…', small: 'Aplikaci ještě nemáš? Stáhni si ji tady' },
  sv: { title: 'Betygsätt appen', h1: 'Betygsätt appen', p: 'Använder du Elite Hockey Drills? Ett snabbt betyg hjälper andra hockeyfamiljer att hitta den. Det tar 10 sekunder.', ios: 'Betygsätt i App Store', android: 'Betygsätt på Google Play', openIos: 'Öppnar App Store…', openAndroid: 'Öppnar Google Play…', small: 'Har du inte appen än? Hämta den här' },
  de: { title: 'Bewerte die App', h1: 'Bewerte die App', p: 'Du nutzt Elite Hockey Drills? Eine kurze Sterne-Bewertung hilft anderen Eishockey-Familien, die App zu finden. Dauert 10 Sekunden.', ios: 'Im App Store bewerten', android: 'Bei Google Play bewerten', openIos: 'App Store wird geöffnet…', openAndroid: 'Google Play wird geöffnet…', small: 'Noch keine App? Hier herunterladen' },
  fi: { title: 'Arvioi sovellus', h1: 'Arvioi sovellus', p: 'Käytätkö Elite Hockey Drillsiä? Nopea tähtiarvio auttaa muita jääkiekkoperheitä löytämään sen. Siihen menee 10 sekuntia.', ios: 'Arvioi App Storessa', android: 'Arvioi Google Playssa', openIos: 'Avataan App Store…', openAndroid: 'Avataan Google Play…', small: 'Eikö sovellus ole vielä käytössä? Lataa se tästä' },
  ru: { title: 'Оцени приложение', h1: 'Оцени приложение', p: 'Пользуешься Elite Hockey Drills? Быстрая оценка звёздами поможет другим хоккейным семьям найти его. Это займёт 10 секунд.', ios: 'Оценить в App Store', android: 'Оценить в Google Play', openIos: 'Открываем App Store…', openAndroid: 'Открываем Google Play…', small: 'Ещё нет приложения? Скачай его здесь' },
};
const url = (l) => l === 'en' ? 'https://elitehockeydrills.com/rate' : `https://elitehockeydrills.com/${l}/rate.html`;
const appUrl = (l) => l === 'en' ? '/app' : `/${l}/app.html`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

for (const l of LANGS) {
  const t = T[l];
  const html = `<!DOCTYPE html>
<html lang="${l}">
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="/assets/visits.js"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-JH623WRMN8');
  </script>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#070708" />
<meta name="robots" content="noindex" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<title>${esc(t.title)} — Elite Hockey Drills</title>
<meta name="description" content="${esc(t.p)}" />
<style>
  :root { --bg:#070708; --fg:#f2f5f9; --mut:#a6acb4; --gold:#eeb158; --blue:#5aabec; }
  * { box-sizing:border-box; }
  html,body { margin:0; background:var(--bg); color:var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif; }
  main { max-width:520px; margin:0 auto; padding:56px 16px 40px; text-align:center; }
  .brand { font-size:13px; letter-spacing:.18em; text-transform:uppercase; color:var(--mut); }
  .stars { font-size:34px; letter-spacing:6px; color:var(--gold); margin:22px 0 4px; }
  h1 { font-size:34px; line-height:1.05; text-transform:uppercase; margin:8px 0 10px; font-weight:900; }
  .rule { width:120px; height:5px; background:var(--gold); margin:0 auto 18px; }
  p { color:var(--mut); font-size:17px; line-height:1.5; margin:0 0 28px; }
  .btn { display:block; width:100%; padding:17px 18px; margin:0 0 12px; border-radius:12px;
    font-size:17px; font-weight:700; text-decoration:none; }
  .ios { background:var(--fg); color:#000; }
  .android { background:transparent; color:var(--fg); border:2px solid var(--fg); }
  .status { font-size:15px; color:var(--blue); min-height:22px; margin-bottom:18px; }
  .small { font-size:13px; color:var(--mut); margin-top:22px; }
  .small a { color:var(--mut); }
</style>
${LANGS.map((x) => `  <link rel="alternate" hreflang="${x}" href="${url(x)}" />`).join('\n')}
  <link rel="alternate" hreflang="x-default" href="${url('en')}" />
<script src="/assets/lang-switch.js" defer></script>
</head>
<body>
<div class="lang-dd lang-dd--float" data-cur="${l}"></div>
<main>
  <div class="brand">Elite Hockey Drills · Coach David Ciboch</div>
  <div class="stars" aria-hidden="true">★★★★★</div>
  <h1>${esc(t.h1)}</h1>
  <div class="rule"></div>
  <p>${esc(t.p)}</p>
  <div class="status" id="status"></div>
  <a class="btn ios" id="ios" href="${IOS}">${esc(t.ios)}</a>
  <a class="btn android" id="android" href="${PLAY}">${esc(t.android)}</a>
  <div class="small"><a href="${appUrl(l)}?src=rate_page">${esc(t.small)} →</a></div>
</main>
<script>
(function () {
  // ?src=ig_story | email_ny2 | dm ... (defaults to "direct")
  var qs = new URLSearchParams(location.search);
  var src = (qs.get('src') || qs.get('utm_source') || 'direct').replace(/[^a-z0-9_\\-]/gi, '').slice(0, 40) || 'direct';
  var IOS = '${IOS}';
  var ANDROID = '${PLAY}';
  var ua = navigator.userAgent || '';
  var isAndroid = /Android/i.test(ua);
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var target = isAndroid ? ANDROID : (isIOS ? IOS : null);
  var platform = isAndroid ? 'android' : (isIOS ? 'ios' : 'desktop');
  function track(name, cb) {
    var done = false;
    function go() { if (!done) { done = true; cb && cb(); } }
    try { gtag('event', name, { platform: platform, link_source: src, event_callback: go, event_timeout: 700 }); } catch (e) {}
    setTimeout(go, 800);
  }
  ['ios', 'android'].forEach(function (id) {
    document.getElementById(id).addEventListener('click', function () {
      try { gtag('event', 'rate_click', { platform: id, link_source: src }); } catch (e) {}
    });
  });
  if (target) {
    document.getElementById('status').textContent = isAndroid ? ${JSON.stringify(t.openAndroid)} : ${JSON.stringify(t.openIos)};
    track('rate_redirect', function () { location.replace(target); });
  } else {
    track('rate_desktop');
  }
})();
</script>
</body>
</html>
`;
  const file = l === 'en' ? 'rate.html' : `${l}/rate.html`;
  fs.writeFileSync(file, html);
  console.log('wrote', file, html.length);
}
