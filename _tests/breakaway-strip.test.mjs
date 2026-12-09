// The Christmas card for BREAKAWAY on the site's other pages (assets/xmas.js, loaded by visits.js)
// and the money-back line under the Pay button.   node --test _tests/breakaway-strip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { T, LANGS, PRICE, XMAS_END } from '../netlify/lib/breakaway.mjs';
import { makeHandler as checkout } from '../netlify/functions/breakaway-checkout.mjs';

const code = fs.readFileSync('assets/xmas.js', 'utf8');

// Runs the file as a page would. Returns what it put on the page (or null) once its timers ran.
function run(pathname, { now = Date.parse('2026-12-10T12:00:00Z'), closed = false, lang = 'en', asking = false } = {}) {
  const timers = [];
  let added = null;
  const el = () => ({
    attrs: {}, style: {}, className: '',
    setAttribute(k, v) { this.attrs[k] = v; },
    attachShadow() { const root = { innerHTML: '', querySelector: () => ({ addEventListener() {}, getBoundingClientRect: () => ({ left: 10, width: 300, top: 700, bottom: 780, height: 80 }), className: '' }) }; this.root = root; return root; },
  });
  const document = {
    documentElement: { lang }, body: { appendChild(n) { added = n; } },
    createElement: el, querySelector: (q) => (asking && q === '[data-ehd-visits]' ? {} : null), elementFromPoint: () => null,
  };
  const window = {
    location: { pathname }, innerHeight: 800,
    sessionStorage: { getItem: () => (closed ? '1' : null), setItem() {} },
    setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {},
    addEventListener() {}, removeEventListener() {}, getComputedStyle: () => ({ position: 'static' }),
  };
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [now])); } }
  vm.runInNewContext(code, { window, document, Date: FakeDate });
  for (let i = 0; i < timers.length && i < 4; i++) timers[i](); // the first wait, then what it starts
  return added;
}

test('the card shows on the pages that never mentioned BREAKAWAY, in the page language', () => {
  const shows = {
    '/exercises/a-skip-moving.html': 'strip_exercise', '/cs/exercises/a-skip-moving': 'strip_exercise',
    '/library.html': 'strip_library', '/ru/library': 'strip_library',
    '/how-to-skate-faster.html': 'strip_article', '/de/hockey-warm-up.html': 'strip_article', '/articles': 'strip_article',
    '/sv/off-ice-training-mistakes.html': 'strip_article', '/fi/dryland-training-youth-hockey.html': 'strip_article',
    '/program-15-18.html': 'strip_program', '/free-program-12-14.html': 'strip_program',
    '/parents.html': 'strip_page', '/cs/hockey-training-app.html': 'strip_page',
  };
  for (const [p, src] of Object.entries(shows)) {
    const lang = (p.match(/^\/(cs|sv|de|fi|ru)\//) || [])[1] || 'en';
    const n = run(p, { lang });
    assert.ok(n, `${p}: shows`);
    const html = n.root.innerHTML;
    assert.ok(html.includes(`href="${lang === 'en' ? '' : '/' + lang}/breakaway?src=${src}"`), `${p}: leads to the ${lang} sales page as ${src}`);
    assert.ok(html.includes(PRICE[lang].xl), `${p}: shows the ${lang} Christmas price`);
    assert.ok(html.includes(T[lang].menuLink.replace(/&/g, '&amp;')), `${p}: says what it is in ${lang}`);
  }
});

test('the card stays away from the homepage, the quiz, BREAKAWAY itself, paid and legal pages', () => {
  for (const p of ['/', '/index.html', '/cs/', '/cs/index.html', '/breakaway', '/de/breakaway', '/breakaway/program', '/breakaway/thanks',
    '/survey.html', '/ru/survey', '/gift.html', '/redeem.html', '/privacy.html', '/terms.html', '/teams.html', '/app',
    '/program-15-18-office.html', '/program.html', '/seating-chart_1.html']) {
    assert.equal(run(p), null, `${p}: no card`);
  }
});

test('the card ends with the Christmas price, stays closed, and waits for the cookie question', () => {
  const p = '/exercises/a-skip-moving.html';
  assert.ok(run(p, { now: XMAS_END - 60000 }), 'one minute before the price ends: shows');
  assert.equal(run(p, { now: XMAS_END }), null, 'from the moment the price ends: nothing');
  assert.equal(run(p, { closed: true }), null, 'closed in this tab: stays closed');
  assert.equal(run(p, { asking: true }), null, 'while the cookie question is open: waits');
  assert.ok(code.includes(`var END = ${XMAS_END};`), 'the end is the same moment as the price switch');
  assert.ok(fs.readFileSync('assets/visits.js', 'utf8').includes(`new Date().getTime() < ${XMAS_END}`) && fs.readFileSync('assets/visits.js', 'utf8').includes("'/assets/xmas.js'"), 'visits.js loads it until the same moment');
});

test('the payment page says the money-back promise under the Pay button, and never blocks a buyer over it', async () => {
  const sent = [];
  const ok = async (key, method, path, params) => { sent.push(params); return { url: 'https://checkout.stripe.com/c/pay/x' }; };
  for (const l of LANGS) {
    const r = await checkout({ stripeImpl: ok, env: { STRIPE_SECRET_KEY: 'sk' } })(new Request(`https://elitehockeydrills.com/api/breakaway-checkout?lang=${l}&src=ig_bio`));
    assert.equal(r.status, 303);
    assert.equal(sent.at(-1)['custom_text[submit][message]'], T[l].priceAfter, `${l}: the line under the button`);
    assert.match(T[l].priceAfter, /30/, `${l}: it names the 30 days`);
  }
  // Stripe refuses the extra line: the payment page still opens, without it
  const calls = [];
  const picky = async (key, method, path, params) => { calls.push(params); if (params['custom_text[submit][message]']) throw new Error('unknown parameter'); return { url: 'https://checkout.stripe.com/c/pay/y' }; };
  const r = await checkout({ stripeImpl: picky, env: { STRIPE_SECRET_KEY: 'sk' } })(new Request('https://elitehockeydrills.com/api/breakaway-checkout?lang=en&src=ig_bio&tap=1'));
  assert.equal(r.headers.get('location'), 'https://checkout.stripe.com/c/pay/y');
  assert.equal(calls.length, 2);
  assert.equal(calls[1]['custom_text[submit][message]'], undefined);
  assert.equal(calls[1]['metadata[tap]'], '1');
});
