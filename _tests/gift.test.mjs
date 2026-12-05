// node --test _tests/gift.test.mjs  — the gift: payment page, codes, emails, the card, redeeming.
// Stripe and Resend are fakes; the storage is a Map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, LANGS, PRICE, MAX_QTY } from '../netlify/lib/gift-texts.mjs';
import { codeFor, normCode, fulfilGift, redeemGift, buyerEmail, cardPage, thanksPage, VALID_UNTIL, OWNER_EMAIL } from '../netlify/lib/gift.mjs';
import { makeHandler as checkout } from '../netlify/functions/gift-checkout.mjs';
import { makeHandler as thanks } from '../netlify/functions/gift-thanks.mjs';
import { makeHandler as redeem, PER_IP_PER_HOUR } from '../netlify/functions/gift-redeem.mjs';

const ENV = { COOKIE_SECRET: 'test-secret', RESEND_API_KEY: 're-key', STRIPE_SECRET_KEY: 'sk_test' };
const memStore = () => {
  const m = new Map();
  const s = {
    get: async (k) => m.get(k) ?? null,
    set: async (k, v, o) => { if (o?.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, v); return { modified: true }; },
  };
  const f = () => s;
  f.map = m; f.s = s;
  return f;
};
const mailer = (ok = true) => {
  const sent = [];
  const fetchImpl = async (url, init) => {
    sent.push({ url, ...JSON.parse(init.body), auth: init.headers.Authorization });
    return { ok, status: ok ? 200 : 500, text: async () => 'nope', json: async () => ({}) };
  };
  return { sent, fetchImpl };
};
const session = (over = {}) => ({
  id: 'cs_test_abc123', payment_status: 'paid', currency: 'czk', amount_subtotal: 279000, amount_total: 279000,
  customer_details: { email: ' Parent@Example.com ', name: 'Jana Nováková' },
  metadata: { kind: 'gift', lang: 'cs', src: 'email_gift', unit: '279000' },
  ...over,
});

test('every language has every text, and a price', () => {
  const keys = Object.keys(T.en);
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(T[l]).sort(), [...keys].sort(), `keys of ${l}`);
    for (const k of keys) {
      const a = T.en[k], b = T[l][k];
      assert.equal(Array.isArray(b), Array.isArray(a), `${l}.${k}`);
      if (Array.isArray(a)) assert.equal(b.length, a.length, `${l}.${k} length`);
      const holes = (s) => (JSON.stringify(s).match(/\{\w+\}/g) || []).sort().join();
      assert.equal(holes(b), holes(a), `${l}.${k} placeholders`);
      assert.equal(/iPhone/i.test(JSON.stringify(b)), false, `${l}.${k} says iPhone`);
    }
    assert.ok(PRICE[l].amount > 0 && PRICE[l].cur.length === 3 && PRICE[l].label);
  }
});

test('codes: same payment gives the same code, different payments differ, typing is forgiven', async () => {
  const a = await codeFor('s', 'cs_1', 0);
  assert.match(a, /^EHD-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(await codeFor('s', 'cs_1', 0), a);
  assert.notEqual(await codeFor('s', 'cs_1', 1), a);
  assert.notEqual(await codeFor('s', 'cs_2', 0), a);
  assert.notEqual(await codeFor('other', 'cs_1', 0), a);
  assert.equal(normCode(a.toLowerCase().replace(/-/g, ' ')), a);
  assert.equal(normCode(a.slice(4)), a);
  assert.equal(normCode('EHD-0000-1111'), null);
  assert.equal(normCode('hello'), null);
  assert.equal(normCode(''), null);
});

test('the payment page: one payment, the language\'s price and currency, marked as a gift', async () => {
  for (const lang of LANGS) {
    let got;
    const h = checkout({ env: ENV, stripeImpl: async (key, method, path, params) => { got = { key, method, path, params }; return { url: 'https://checkout.stripe.com/c/pay/x' }; } });
    const res = await h(new Request(`https://elitehockeydrills.com/api/gift-checkout?lang=${lang}&src=ig_story`, { method: 'POST' }));
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), 'https://checkout.stripe.com/c/pay/x');
    assert.equal(got.path, 'checkout/sessions');
    assert.equal(got.params.mode, 'payment');
    assert.equal(got.params['line_items[0][price_data][currency]'], PRICE[lang].cur);
    assert.equal(got.params['line_items[0][price_data][unit_amount]'], String(PRICE[lang].amount));
    assert.equal(got.params['metadata[kind]'], 'gift');
    assert.equal(got.params['metadata[lang]'], lang);
    assert.equal(got.params['metadata[src]'], 'ig_story');
    assert.equal(got.params['line_items[0][adjustable_quantity][maximum]'], String(MAX_QTY));
    assert.equal(got.params.success_url, 'https://elitehockeydrills.com/gift/thanks?session_id={CHECKOUT_SESSION_ID}');
    assert.equal('allow_promotion_codes' in got.params, false);
  }
});

test('the payment page: form fields win, unknown language is English, Stripe down sends the buyer back', async () => {
  let got;
  const h = checkout({ env: ENV, stripeImpl: async (k, m, p, params) => { got = params; return { url: 'https://checkout.stripe.com/y' }; } });
  await h(new Request('https://x.test/api/gift-checkout', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'lang=sv&src=%3Cb%3Efooter' }));
  assert.equal(got['metadata[lang]'], 'sv');
  assert.equal(got['metadata[src]'], 'bfooter');
  await h(new Request('https://x.test/api/gift-checkout?lang=xx'));
  assert.equal(got['metadata[lang]'], 'en');
  const down = checkout({ env: ENV, stripeImpl: async () => { throw new Error('Stripe error 500'); } });
  const res = await down(new Request('https://x.test/api/gift-checkout?lang=de', { method: 'POST' }));
  assert.equal(res.headers.get('location'), 'https://x.test/de/gift?pay=failed');
});

test('after payment: the code is stored, the buyer is emailed once, the owner is told once', async () => {
  const store = memStore(); const m = mailer();
  const a = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: m.fetchImpl, now: () => 1765000000000 });
  assert.equal(a.codes.length, 1);
  assert.equal(a.lang, 'cs');
  assert.equal(a.email, 'parent@example.com');
  assert.equal(a.emailed, true);
  const gift = JSON.parse(store.map.get(`gift-${a.codes[0]}`));
  assert.equal(gift.buyer, 'parent@example.com');
  assert.equal(gift.src, 'email_gift');
  assert.equal(m.sent.length, 2);
  const [buyer, owner] = m.sent;
  assert.deepEqual(buyer.to, ['parent@example.com']);
  assert.equal(buyer.subject, T.cs.mailSubject);
  assert.ok(buyer.text.includes(a.codes[0]) && buyer.html.includes(a.codes[0]));
  assert.ok(buyer.text.includes(`/gift/card?c=${a.codes[0]}&l=cs`));
  assert.deepEqual(owner.to, [OWNER_EMAIL]);
  assert.match(owner.subject, /^Gift sold: 1 x/);
  assert.match(owner.text, /2790\.00 CZK/);

  // The webhook and the thanks page both run: nothing is sent twice, the code is the same.
  const b = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: m.fetchImpl, now: () => 1765000001000 });
  assert.deepEqual(b.codes, a.codes);
  assert.equal(b.emailed, true);
  assert.equal(m.sent.length, 2);
});

test('after payment: two gifts in one payment give two codes', async () => {
  const store = memStore(); const m = mailer();
  const r = await fulfilGift({ session: session({ amount_subtotal: 558000, amount_total: 558000 }), store: store.s, env: ENV, fetchImpl: m.fetchImpl });
  assert.equal(r.codes.length, 2);
  assert.notEqual(r.codes[0], r.codes[1]);
  assert.ok(store.map.has(`gift-${r.codes[0]}`) && store.map.has(`gift-${r.codes[1]}`));
  assert.ok(m.sent[0].text.includes(r.codes[0]) && m.sent[0].text.includes(r.codes[1]));
  const many = await fulfilGift({ session: session({ id: 'cs_test_big', amount_subtotal: 279000 * 500 }), store: store.s, env: ENV, fetchImpl: m.fetchImpl });
  assert.equal(many.codes.length, MAX_QTY);
});

test('after payment: a failed buyer email is tried again later, and the owner is told it failed', async () => {
  const store = memStore(); const bad = mailer(false);
  const a = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: bad.fetchImpl, now: () => 1000000 });
  assert.equal(a.emailed, false);
  assert.ok(store.map.has(`gift-${a.codes[0]}`), 'the code exists even without the email');
  const good = mailer();
  const soon = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: good.fetchImpl, now: () => 1005000 });
  assert.equal(soon.emailed, false);
  assert.equal(good.sent.length, 0, 'not within the first half minute');
  const later = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: good.fetchImpl, now: () => 1060000 });
  assert.equal(later.emailed, true);
  assert.equal(good.sent.length, 1);
  assert.deepEqual(good.sent[0].to, ['parent@example.com']);
});

test('the thanks page: unpaid shows no code; paid shows the code and the print link; other sessions are sent away', async () => {
  const store = memStore(); const m = mailer();
  const mk = (s) => thanks({ env: ENV, store, fetchImpl: m.fetchImpl, stripeImpl: async (k, method, path) => { assert.equal(path, `checkout/sessions/${s.id}`); return s; } });
  const unpaid = await mk(session({ payment_status: 'unpaid' }))(new Request('https://x.test/gift/thanks?session_id=cs_test_abc123'));
  assert.equal(unpaid.status, 402);
  assert.equal(store.map.size, 0);
  const res = await mk(session())(new Request('https://x.test/gift/thanks?session_id=cs_test_abc123'));
  assert.equal(res.status, 200);
  const page = await res.text();
  const code = await codeFor(ENV.COOKIE_SECRET, 'cs_test_abc123', 0);
  assert.ok(page.includes(code));
  assert.ok(page.includes(`/gift/card?c=${code}&amp;l=cs`));
  assert.ok(page.includes(T.cs.thanksH));
  assert.ok(page.includes('parent@example.com'));
  const program = await mk(session({ metadata: { program: '19-39' } }))(new Request('https://x.test/gift/thanks?session_id=cs_test_abc123'));
  assert.equal(program.status, 302);
  const junk = await mk(session())(new Request('https://x.test/gift/thanks?session_id=../../etc'));
  assert.equal(junk.status, 302);
});

test('the card: only for a code that exists, in the asked language', async () => {
  const store = memStore(); const m = mailer();
  const { codes } = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: m.fetchImpl });
  const h = thanks({ env: ENV, store, fetchImpl: m.fetchImpl, stripeImpl: async () => { throw new Error('not called'); } });
  const ok = await h(new Request(`https://x.test/gift/card?c=${codes[0]}&l=de`));
  assert.equal(ok.status, 200);
  const page = await ok.text();
  assert.ok(page.includes(codes[0]) && page.includes(T.de.cardTitle) && page.includes('elitehockeydrills.com/de/redeem'));
  const own = await (await h(new Request(`https://x.test/gift/card?c=${codes[0]}`))).text();
  assert.ok(own.includes(T.cs.cardTitle), 'no language asked: the buyer\'s');
  assert.equal((await h(new Request('https://x.test/gift/card?c=EHD-AAAA-BBBB'))).status, 404);
  assert.equal((await h(new Request('https://x.test/gift/card?c=<script>'))).status, 404);
});

test('pages and emails never carry markup from a buyer or a typed code', () => {
  const page = thanksPage({ lang: 'en', codes: ['EHD-AAAA-BBBB'], email: '"><img src=x>@e.com', emailed: true, session: session({ id: 'cs_test_</script>' }) });
  assert.equal(page.includes('<img src=x>'), false);
  assert.equal(page.includes('</script>\''), false);
  assert.equal(/cs_test_<\/script>/.test(page), false);
  assert.ok(cardPage({ lang: 'ru', code: 'EHD-AAAA-BBBB' }).includes(T.ru.cardTitle));
  assert.ok(buyerEmail('fi', ['EHD-AAAA-BBBB']).html.includes('EHD-AAAA-BBBB'));
});

const post = (body, ip = '1.2.3.4') => [new Request('https://elitehockeydrills.com/api/gift-redeem', { method: 'POST', body: JSON.stringify(body) }), { ip }];
async function sold() {
  const store = memStore();
  const { codes } = await fulfilGift({ session: session(), store: store.s, env: ENV, fetchImpl: mailer().fetchImpl });
  return { store, code: codes[0] };
}

test('redeem: the owner is told whose year to switch on, the code is marked used, the player gets a note', async () => {
  const { store, code } = await sold(); const m = mailer();
  const h = redeem({ store, env: ENV, fetchImpl: m.fetchImpl, now: () => 1766000000000 });
  const res = await h(...post({ code: code.toLowerCase(), email: ' Kid@Example.com ', lang: 'cs' }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  const [owner, player] = m.sent;
  assert.deepEqual(owner.to, [OWNER_EMAIL]);
  assert.equal(owner.subject, 'Gift code used: switch on one year for kid@example.com');
  assert.equal(owner.reply_to, 'kid@example.com');
  assert.ok(owner.text.includes(code) && owner.text.includes('parent@example.com'));
  assert.deepEqual(player.to, ['kid@example.com']);
  assert.equal(player.subject, T.cs.pMailSubject);
  const gift = JSON.parse(store.map.get(`gift-${code}`));
  assert.equal(gift.redeemedBy, 'kid@example.com');

  // Same player again: fine, and nobody is emailed twice. Someone else: refused.
  const again = await h(...post({ code, email: 'kid@example.com', lang: 'cs' }));
  assert.equal(again.status, 200);
  assert.equal(m.sent.length, 2);
  const other = await h(...post({ code, email: 'thief@example.com', lang: 'en' }));
  assert.equal(other.status, 409);
  assert.equal((await other.json()).error, 'already_used');
  assert.equal(m.sent.length, 2);
});

test('redeem: bad input, unknown code, hidden field', async () => {
  const { store, code } = await sold(); const m = mailer();
  const h = redeem({ store, env: ENV, fetchImpl: m.fetchImpl });
  for (const [body, status, error] of [
    [{ code: 'nope', email: 'kid@example.com' }, 400, 'invalid_code'],
    [{ code, email: 'not-an-email' }, 400, 'invalid_email'],
    [{ code: 'EHD-AAAA-BBBB', email: 'kid@example.com' }, 404, 'unknown_code'],
  ]) {
    const res = await h(...post(body));
    assert.equal(res.status, status);
    assert.equal((await res.json()).error, error);
  }
  assert.deepEqual(await (await h(...post({ code, email: 'kid@example.com', website: 'http://spam' }))).json(), { ok: true });
  assert.equal(m.sent.length, 0);
  assert.equal(JSON.parse(store.map.get(`gift-${code}`)).redeemedBy, undefined);
  assert.equal((await h(new Request('https://x/api/gift-redeem'), {})).status, 405);
  assert.equal((await h(new Request('https://x/api/gift-redeem', { method: 'POST', body: 'hello' }), {})).status, 400);
});

test('redeem: when the owner cannot be told, the code stays unused and the page says to write in', async () => {
  const { store, code } = await sold();
  for (const h of [redeem({ store, env: ENV, fetchImpl: mailer(false).fetchImpl }), redeem({ store, env: { COOKIE_SECRET: 'x' }, fetchImpl: mailer().fetchImpl })]) {
    const res = await h(...post({ code, email: 'kid@example.com' }));
    assert.equal(res.status, 502);
    assert.equal((await res.json()).error, 'not_delivered');
  }
  assert.equal(JSON.parse(store.map.get(`gift-${code}`)).redeemedBy, undefined);
});

test('redeem: a code is refused after 31 Dec 2027, and guessing is limited per connection', async () => {
  const { store, code } = await sold(); const m = mailer();
  const late = await redeemGift({ code, email: 'kid@example.com', lang: 'en', store: store.s, env: ENV, fetchImpl: m.fetchImpl, now: () => VALID_UNTIL });
  assert.equal(late.error, 'expired');
  const lastDay = await redeemGift({ code, email: 'kid@example.com', lang: 'en', store: store.s, env: ENV, fetchImpl: m.fetchImpl, now: () => VALID_UNTIL - 1000 });
  assert.equal(lastDay.ok, true);

  const h = redeem({ store, env: ENV, fetchImpl: m.fetchImpl, now: () => 1766000000000 });
  for (let i = 0; i < PER_IP_PER_HOUR; i++) assert.equal((await h(...post({ code: 'EHD-AAAA-BBBB', email: 'a@b.co' }, '5.5.5.5'))).status, 404);
  assert.equal((await h(...post({ code: 'EHD-AAAA-BBBB', email: 'a@b.co' }, '5.5.5.5'))).status, 429);
  assert.equal((await h(...post({ code: 'EHD-AAAA-BBBB', email: 'a@b.co' }, '6.6.6.6'))).status, 404);
});
