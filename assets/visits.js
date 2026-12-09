/* Elite Hockey Drills: visit counting (Google Analytics), with a choice for visitors in Europe.

   Every page loads this file where Google's own tag used to be. The small inline snippet on
   each page only queues its calls (dataLayer); nothing reaches Google until start() runs.

   - Outside Europe: Google Analytics starts straight away, unless the visitor said no.
   - In Europe (worked out from the time zone set on the device): nothing starts until the
     visitor says OK. Both answers are kept in this browser: localStorage "ehd_cookies" =
     "yes" | "no". Nothing else is stored and nothing is sent anywhere about the answer.
   - Any element with data-cookie-choice (the privacy page has one) opens the question again,
     for visitors anywhere.
   - Adding ?cookies=ask to any address shows the question as a visitor in Europe sees it.

   The two buttons look the same on purpose: no nudging. The texts below must stay in step in
   all six site languages, and section 10 of the privacy pages describes what this file does.
   Written in plain old JavaScript so that an old browser never loses the page over it. */
(function () {
  'use strict';

  var ID = 'G-JH623WRMN8';
  var KEY = 'ehd_cookies';

  var T = {
    en: { q: 'We would like to count visits with Google Analytics, which uses cookies. Is that OK?', yes: 'OK', no: 'No thanks', more: 'Privacy Policy', done: 'Saved. Thank you.', href: '/privacy.html#website' },
    cs: { q: 'Rádi bychom počítali návštěvy pomocí Google Analytics, který používá soubory cookie. Souhlasíš?', yes: 'Souhlasím', no: 'Ne, díky', more: 'Ochrana osobních údajů', done: 'Uloženo. Díky.', href: '/cs/privacy.html#website' },
    sv: { q: 'Vi vill gärna räkna besök med Google Analytics, som använder kakor (cookies). Är det okej?', yes: 'Okej', no: 'Nej tack', more: 'Integritetspolicy', done: 'Sparat. Tack.', href: '/sv/privacy.html#website' },
    de: { q: 'Wir möchten Besuche mit Google Analytics zählen. Dabei werden Cookies verwendet. Ist das für dich in Ordnung?', yes: 'In Ordnung', no: 'Nein danke', more: 'Datenschutzerklärung', done: 'Gespeichert. Danke.', href: '/de/privacy.html#website' },
    fi: { q: 'Haluaisimme laskea käynnit Google Analyticsilla, joka käyttää evästeitä. Sopiiko se sinulle?', yes: 'Sopii', no: 'Ei kiitos', more: 'Tietosuojaseloste', done: 'Tallennettu. Kiitos.', href: '/fi/privacy.html#website' },
    ru: { q: 'Мы хотели бы считать посещения с помощью Google Analytics, который использует файлы cookie. Вы согласны?', yes: 'Да, хорошо', no: 'Нет, спасибо', more: 'Политика конфиденциальности', done: 'Сохранено. Спасибо.', href: '/ru/privacy.html#website' }
  };

  function saved() { try { return window.localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { window.localStorage.setItem(KEY, v); } catch (e) {} }

  // Europe = the EU and its neighbours, by the device's time zone. When the browser cannot say
  // (or says plain UTC), we ask: asking once too often is the safe mistake.
  function europe() {
    var tz = '';
    try { tz = window.Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (!tz || tz === 'UTC' || tz === 'GMT' || tz.indexOf('Etc/') === 0) return true;
    return /^(Europe\/|Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe|Faeroe)$|Arctic\/Longyearbyen$|Asia\/(Nicosia|Famagusta)$|Indian\/(Reunion|Mayotte)$|America\/(Guadeloupe|Martinique|Cayenne|Marigot)$)/.test(tz);
  }

  // ---------- Google Analytics on / off ----------
  var loaded = false;
  function start() {
    window['ga-disable-' + ID] = false;
    if (loaded) return;
    loaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    (document.head || document.documentElement).appendChild(s);
  }
  function stop() {
    window['ga-disable-' + ID] = true;
    // Remove the Google Analytics cookies this browser may already hold.
    var host = window.location.hostname, parts = host.split('.');
    var domains = ['', host];
    if (parts.length > 1) domains.push('.' + parts.slice(-2).join('.'));
    var all = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < all.length; i++) {
      var name = all[i].split('=')[0].replace(/^\s+|\s+$/g, '');
      if (name.indexOf('_ga') !== 0) continue;
      for (var d = 0; d < domains.length; d++) {
        document.cookie = name + '=; Max-Age=0; path=/' + (domains[d] ? '; domain=' + domains[d] : '');
      }
    }
  }

  // ---------- the question ----------
  var host = null, wrap = null, card = null, last = 0, pending = 0, settle = 0;

  var CSS =
    '.w{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:2147483000;display:flex;pointer-events:none;transition:bottom .25s ease}' +
    '.c{pointer-events:auto;box-sizing:border-box;width:100%;max-width:430px;background:#0E0E13;color:#ECEDEF;border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:14px 16px;box-shadow:0 18px 50px rgba(0,0,0,.6);font-family:"Inter Tight",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;font-size:14px;line-height:1.45;font-weight:400;text-align:left;letter-spacing:0}' +
    'p{margin:0 0 12px;padding:0}' +
    'a{color:#8ED0F5;text-decoration:underline;white-space:nowrap}' +
    '.b{display:flex;gap:10px}' +
    'button{flex:1 1 0;min-width:0;min-height:42px;margin:0;padding:9px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:#1B1B23;color:#ECEDEF;font-family:inherit;font-size:14px;font-weight:600;line-height:1.2;cursor:pointer;-webkit-appearance:none;appearance:none}' +
    'button:hover{background:#262630}' +
    'button:focus-visible,a:focus-visible{outline:2px solid #8ED0F5;outline-offset:2px}' +
    '.d{margin:0}' +
    // On a computer it sits bottom right: the pages keep their headline and buy button on the left.
    '@media (min-width:720px){.w{left:auto;right:20px;bottom:20px}.c{width:430px}}';

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

  function fixedAt(x, y) {
    var el = document.elementFromPoint(x, y);
    while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement) {
      if (window.getComputedStyle(el).position === 'fixed') return el;
      el = el.parentElement;
    }
    return null;
  }

  // Sit above whatever the page already pins to the bottom of the screen (a buy bar, the
  // language hint), so the question never covers a button people came for.
  function lift() {
    if (!host) return;
    last = new Date().getTime();
    var h = window.innerHeight, r0 = card.getBoundingClientRect();
    var x = Math.round(r0.left + r0.width / 2), top = h, i, el, r;
    host.style.display = 'none';
    try {
      for (i = 0; i < 3; i++) {
        el = i ? (fixedAt(x, top - 14) || fixedAt(x, top - 30)) : fixedAt(x, h - 3);
        if (!el) break;
        r = el.getBoundingClientRect();
        if (r.height > h * 0.3 || r.top >= top || r.bottom < top - 44) break;
        top = r.top;
      }
    } catch (e) {}
    host.style.display = '';
    var up = h - top;
    if (up > h * 0.5) up = 0;
    wrap.style.bottom = up > 0 ? (Math.round(up) + 10) + 'px' : '';
  }
  function liftSoon() {
    if (!host) return;
    if (!pending) {
      var wait = 220 - (new Date().getTime() - last);
      pending = window.setTimeout(function () { pending = 0; lift(); }, wait > 0 ? wait : 0);
    }
    // Bars usually slide in or out: look once more when the page has come to rest.
    window.clearTimeout(settle);
    settle = window.setTimeout(lift, 650);
  }

  function close() {
    if (!host) return;
    window.clearTimeout(pending); pending = 0;
    window.clearTimeout(settle);
    window.removeEventListener('scroll', liftSoon);
    window.removeEventListener('resize', liftSoon);
    if (host.parentNode) host.parentNode.removeChild(host);
    host = wrap = card = null;
  }

  function ask(again) {
    if (host) return;
    var lang = String(document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    var t = T[lang] || T.en;
    host = document.createElement('div');
    host.setAttribute('data-ehd-visits', '');
    host.setAttribute('lang', T[lang] ? lang : 'en');
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' + CSS + '</style>' +
      '<div class="w"><div class="c" role="region" aria-label="Cookies">' +
      '<p>' + esc(t.q) + ' <a href="' + esc(t.href) + '">' + esc(t.more) + '</a></p>' +
      '<div class="b"><button type="button" data-v="yes">' + esc(t.yes) + '</button><button type="button" data-v="no">' + esc(t.no) + '</button></div>' +
      '</div></div>';
    wrap = root.querySelector('.w');
    card = root.querySelector('.c');
    var buttons = root.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        var v = this.getAttribute('data-v');
        save(v);
        if (v === 'yes') start(); else stop();
        if (!again) { close(); return; }
        // Opened from the privacy page: say that the answer was kept, then leave.
        card.innerHTML = '<p class="d">' + esc(t.done) + '</p>';
        window.setTimeout(close, 1800);
      });
    }
    document.body.appendChild(host);
    lift();
    window.addEventListener('scroll', liftSoon, { passive: true });
    window.addEventListener('resize', liftSoon);
    window.setTimeout(liftSoon, 700);
    window.setTimeout(liftSoon, 2500);
  }

  function ready(fn) {
    if (document.body && document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  // ---------- decide ----------
  var force = /[?&]cookies=ask(&|$)/.test(window.location.search);
  var choice = force ? null : saved();
  if (choice === 'yes') start();
  else if (choice === 'no') { /* asked before and declined: nothing starts */ }
  else if (force || europe()) ready(function () { ask(false); });
  else start();

  // "Change my cookie choice" on the privacy page.
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el.nodeType === 1) {
      if (el.hasAttribute('data-cookie-choice')) { e.preventDefault(); ask(true); return; }
      el = el.parentNode;
    }
  });

  // ---------- the Christmas card (BREAKAWAY) ----------
  // It lives in its own file, assets/xmas.js (built by _build_breakaway_strip.mjs), which decides
  // on which pages it shows and waits for the question above. It does nothing after the Christmas
  // price ends (1 January 2027, 05:00 UTC); from then on this block can be deleted.
  if (new Date().getTime() < 1798779600000) {
    try {
      var x = document.createElement('script');
      x.async = true;
      x.src = '/assets/xmas.js';
      (document.head || document.documentElement).appendChild(x);
    } catch (e) {}
  }
})();
