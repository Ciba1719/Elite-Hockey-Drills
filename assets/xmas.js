/* Elite Hockey Drills: the Christmas card for BREAKAWAY. BUILT by _build_breakaway_strip.mjs
   (do not edit by hand; change the builder and run it again).

   Until the Christmas price of BREAKAWAY ends (midnight in Toronto after 31 December 2026) the
   exercise pages, the articles, the library and the program pages show one small card at the
   bottom of the screen that leads to the BREAKAWAY sales page in the page's own language.
   After that moment this file does nothing.

   - Loaded by visits.js, so it runs on every page; the list below decides where it shows.
   - It waits until the cookie question (visits.js) is answered and never covers a bar the page
     itself pins to the bottom: it sits above it.
   - Closing it keeps it closed in this browser tab (sessionStorage "ehd_xmas"). Nothing else
     is stored and nothing is sent anywhere.
   Plain old JavaScript, like visits.js. */
(function () {
  'use strict';

  var END = 1798779600000; // 2027-01-01T05:00:00.000Z
  if (new Date().getTime() >= END) return;

  var T = {
    "en": {
      "a": "BREAKAWAY: the Christmas break program",
      "b": "$49 · Christmas price until 31 December",
      "x": "Close",
      "href": "/breakaway"
    },
    "cs": {
      "a": "BREAKAWAY: program na vánoční pauzu",
      "b": "1 190 Kč · Vánoční cena do 31. prosince",
      "x": "Zavřít",
      "href": "/cs/breakaway"
    },
    "sv": {
      "a": "BREAKAWAY: programmet för jullovet",
      "b": "549 kr · Julpris till och med 31 december",
      "x": "Stäng",
      "href": "/sv/breakaway"
    },
    "de": {
      "a": "BREAKAWAY: das Programm für die Weihnachtspause",
      "b": "49 € · Weihnachtspreis bis 31. Dezember",
      "x": "Schließen",
      "href": "/de/breakaway"
    },
    "fi": {
      "a": "BREAKAWAY: joululomaohjelma",
      "b": "49 € · Jouluhinta voimassa 31. joulukuuta asti",
      "x": "Sulje",
      "href": "/fi/breakaway"
    },
    "ru": {
      "a": "BREAKAWAY: программа на новогодние каникулы",
      "b": "$49 · Новогодняя цена — до 31 декабря",
      "x": "Закрыть",
      "href": "/ru/breakaway"
    }
  };

  // Which pages show it, by the address without the language folder and without ".html".
  var path = window.location.pathname.replace(/\/+$/, '').replace(/\.html$/, '').replace(/^\/(cs|sv|de|fi|ru)(\/|$)/, '/').replace(/^\/+/, '');
  var kind = /^exercises\/./.test(path) ? 'exercise'
    : path === 'library' ? 'library'
    : /^(articles|how-to-[a-z-]+|hockey-(conditioning|injury-prevention|warm-up)|off-ice-[a-z-]+|dryland-[a-z-]+)$/.test(path) ? 'article'
    : /^(free-program-[0-9a-z-]+|program-(9-11|12-14|15-18|19-39|40-plus))$/.test(path) ? 'program'
    : /^(parents|hockey-training-app)$/.test(path) ? 'page'
    : '';
  if (!kind) return;

  var KEY = 'ehd_xmas';
  function closed() { try { return window.sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function keepClosed() { try { window.sessionStorage.setItem(KEY, '1'); } catch (e) {} }
  if (closed()) return;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

  var host = null, card = null, last = 0, pending = 0, settle = 0;

  function fixedAt(x, y) {
    var el = document.elementFromPoint(x, y);
    while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement) {
      if (window.getComputedStyle(el).position === 'fixed') return el;
      el = el.parentElement;
    }
    return null;
  }

  // Sit above whatever the page already pins to the bottom of the screen (the "Get the app" bar
  // on an exercise page), so the card never covers a button people came for.
  function lift() {
    if (!host) return;
    last = new Date().getTime();
    var h = window.innerHeight, r0 = card.getBoundingClientRect();
    // A pinned bar can be narrower than the screen and float a few pixels above the edge:
    // look under the card's left end, middle and right end, at three heights.
    var xs = [Math.round(r0.left + 12), Math.round(r0.left + r0.width / 2), Math.round(r0.right - 12)];
    var ys = [3, 14, 30], top = h, i, j, k, el, r, best;
    host.style.display = 'none';
    try {
      for (i = 0; i < 3; i++) {
        best = null;
        for (j = 0; j < xs.length; j++) {
          for (k = 0; k < ys.length; k++) {
            el = fixedAt(xs[j], top - ys[k]);
            if (!el) continue;
            r = el.getBoundingClientRect();
            if (r.height > h * 0.3 || r.top >= top || r.bottom < top - 44) continue;
            if (best === null || r.top < best) best = r.top;
          }
        }
        if (best === null) break;
        top = best;
      }
    } catch (e) {}
    host.style.display = '';
    var up = h - top;
    if (up > h * 0.5) up = 0;
    host.style.bottom = up > 0 ? (Math.round(up) + 10) + 'px' : '';
  }
  function liftSoon() {
    if (!host) return;
    if (!pending) {
      var wait = 220 - (new Date().getTime() - last);
      pending = window.setTimeout(function () { pending = 0; lift(); }, wait > 0 ? wait : 0);
    }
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
    host = card = null;
  }

  function show() {
    if (host || closed() || !document.body) return;
    var lang = String(document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    var t = T[lang] || T.en;
    var el = document.createElement('div');
    if (!el.attachShadow) return; // a very old browser: no card, the page is untouched
    el.setAttribute('data-ehd-xmas', '');
    el.setAttribute('lang', T[lang] ? lang : 'en');
    var root = el.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>:host{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:2147482000;display:flex;pointer-events:none;transition:bottom .25s ease}.c{pointer-events:auto;box-sizing:border-box;display:flex;align-items:center;gap:4px;width:100%;max-width:460px;padding:9px 6px 9px 14px;border-radius:16px;background:radial-gradient(120% 180% at 0% 0%,rgba(226,87,76,.34),transparent 62%),#0E0E13;border:1px solid rgba(226,87,76,.6);box-shadow:0 16px 44px rgba(0,0,0,.6);font-family:"Inter Tight",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;letter-spacing:0;text-align:left;opacity:0;transform:translateY(14px);transition:opacity .3s ease,transform .3s ease}.c.on{opacity:1;transform:none}a{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:12px;color:#fff;text-decoration:none}.t{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}b{font-size:14px;line-height:1.25;font-weight:700;color:#fff}.p{font-size:12.5px;line-height:1.3;font-weight:500;color:#E8B777}.go{flex:0 0 auto;width:34px;height:34px;border-radius:50%;background:#E2574C;color:#fff;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;line-height:1}a:hover .go{filter:brightness(1.1)}button{flex:0 0 auto;width:40px;height:40px;margin:0;padding:0;border:0;border-radius:50%;background:transparent;color:#9DA2AC;font-family:inherit;font-size:22px;line-height:1;cursor:pointer;-webkit-appearance:none;appearance:none}button:hover{color:#fff}a:focus-visible,button:focus-visible{outline:2px solid #8ED0F5;outline-offset:2px;border-radius:10px}@media (min-width:720px){:host{right:auto;left:20px;bottom:20px}.c{width:440px}}@media (prefers-reduced-motion:reduce){.c{transition:none;transform:none}:host{transition:none}}</style>' +
      '<div class="c" role="complementary" aria-label="BREAKAWAY">' +
      '<a href="' + t.href + '?src=strip_' + kind + '"><span class="t"><b>\uD83C\uDF84 ' + esc(t.a) + '</b><span class="p">' + esc(t.b) + '</span></span><span class="go" aria-hidden="true">\u2192</span></a>' +
      '<button type="button" aria-label="' + esc(t.x) + '">\u00D7</button>' +
      '</div>';
    host = el;
    card = root.querySelector('.c');
    root.querySelector('button').addEventListener('click', function () { keepClosed(); close(); });
    document.body.appendChild(host);
    lift();
    window.setTimeout(function () { if (card) card.className = 'c on'; }, 30);
    window.addEventListener('scroll', liftSoon, { passive: true });
    window.addEventListener('resize', liftSoon);
    window.setTimeout(liftSoon, 700);
    window.setTimeout(liftSoon, 2500);
  }

  // The cookie question goes first: the card waits until it is answered.
  var tries = 0;
  function ready() {
    if (new Date().getTime() >= END) return;
    if (document.querySelector('[data-ehd-visits]')) { if (++tries < 120) window.setTimeout(ready, 1000); return; }
    show();
  }
  window.setTimeout(ready, 2500);
})();
