// node --test _tests/team-enquiry.test.mjs  — /api/team-enquiry against a fake Resend and MailerLite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler, PER_IP_PER_HOUR, GROUP_NAME, clean } from '../netlify/functions/team-enquiry.mjs';

function fakeWorld({ subscribers = {}, group = true, resendOk = true, mlOk = true } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ host: u.host, method: init.method || 'GET', path: u.pathname + u.search, body, auth: init.headers?.Authorization });
    const ok = (data) => ({ ok: true, status: 200, json: async () => ({ data }), text: async () => '' });
    const bad = (status) => ({ ok: false, status, json: async () => ({}), text: async () => 'nope' });
    if (u.host === 'api.resend.com') return resendOk ? ok({ id: 'mail1' }) : bad(500);
    if (!mlOk) return bad(500);
    if (u.pathname === '/api/groups') return ok(group ? [{ id: '77', name: GROUP_NAME }] : []);
    if (u.pathname.startsWith('/api/subscribers/') && (init.method || 'GET') === 'GET') {
      const s = subscribers[decodeURIComponent(u.pathname.split('/').pop())];
      return s ? ok(s) : bad(404);
    }
    if (u.pathname === '/api/subscribers' && init.method === 'POST') return ok({ id: 'sub1', ...body });
    return bad(500);
  };
  return { fetchImpl, calls };
}
const memStore = (fail = false) => {
  const m = new Map();
  const f = () => ({
    get: async (k) => { if (fail) throw new Error('store down'); return m.get(k) ?? null; },
    set: async (k, v) => { if (fail) throw new Error('store down'); m.set(k, v); },
  });
  f.map = m;
  return f;
};
const post = (body, ip = '1.2.3.4') => [new Request('https://elitehockeydrills.com/api/team-enquiry', { method: 'POST', body: JSON.stringify(body) }), { ip }];
const ENV = { MAILERLITE_API_TOKEN: 'ml-token', RESEND_API_KEY: 're-key' };
const GOOD = { team: 'HC Kometa U14', players: 18, ageGroup: 'u14', name: 'Jan Novak', country: 'Czechia', email: ' Jan@Example.com ', message: 'We train twice a week off the ice.', lang: 'cs', src: 'ig_story' };

test('a full enquiry is kept, emailed to the owner and added to the list', async () => {
  const w = fakeWorld();
  const store = memStore();
  const h = makeHandler({ fetchImpl: w.fetchImpl, store, env: ENV, now: () => 1765000000000 });
  const res = await h(...post(GOOD));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, notified: true, listed: true });

  const kept = [...store.map.entries()].find(([k]) => k.startsWith('enq-'));
  assert.ok(kept, 'the enquiry is stored');
  const saved = JSON.parse(kept[1]);
  assert.equal(saved.email, 'jan@example.com');
  assert.equal(saved.players, 18);
  assert.equal(saved.src, 'ig_story');

  const mail = w.calls.find((c) => c.host === 'api.resend.com');
  assert.equal(mail.auth, 'Bearer re-key');
  assert.deepEqual(mail.body.to, ['elitehockeydrills@gmail.com']);
  assert.equal(mail.body.reply_to, 'jan@example.com');
  assert.equal(mail.body.subject, 'Team enquiry: HC Kometa U14 (18 players)');
  assert.match(mail.body.text, /Players: 18/);
  assert.match(mail.body.text, /We train twice a week/);

  const up = w.calls.find((c) => c.path === '/api/subscribers' && c.method === 'POST');
  assert.equal(up.auth, 'Bearer ml-token');
  assert.deepEqual(up.body.groups, ['77']);
  assert.equal(up.body.status, 'active');
  assert.equal(up.body.fields.company, 'HC Kometa U14');
  assert.equal(up.body.fields.team_players, 18);
  assert.equal(up.body.fields.team_age_group, 'u14');
  assert.equal(up.body.fields.lead_source, 'ig_story');
  assert.equal(up.body.fields.language, 'cs');
});

test('bad input is refused before anything is sent', async () => {
  for (const [patch, error] of [
    [{ email: 'not-an-email' }, 'invalid_email'],
    [{ team: '   ' }, 'missing_team'],
    [{ players: 0 }, 'invalid_players'],
    [{ players: 'many' }, 'invalid_players'],
    [{ players: 5000 }, 'invalid_players'],
  ]) {
    const w = fakeWorld();
    const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(), env: ENV });
    const res = await h(...post({ ...GOOD, ...patch }));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, error);
    assert.equal(w.calls.length, 0);
  }
});

test('only POST with a JSON body', async () => {
  const h = makeHandler({ fetchImpl: fakeWorld().fetchImpl, store: memStore(), env: ENV });
  assert.equal((await h(new Request('https://x/api/team-enquiry'), {})).status, 405);
  assert.equal((await h(new Request('https://x/api/team-enquiry', { method: 'POST', body: 'hello' }), {})).status, 400);
});

test('a filled hidden field answers "sent" and does nothing', async () => {
  const w = fakeWorld();
  const store = memStore();
  const h = makeHandler({ fetchImpl: w.fetchImpl, store, env: ENV });
  const res = await h(...post({ ...GOOD, website: 'http://spam.example' }));
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(w.calls.length, 0);
  assert.equal(store.map.size, 0);
});

test('unknown age group, language and source fall back safely; markup is stripped', async () => {
  const w = fakeWorld();
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(), env: ENV });
  await h(...post({ ...GOOD, ageGroup: 'u99', lang: 'xx', src: '<b>x</b> y!', team: '<script>HC</script> Lions', players: '16.9' }));
  const up = w.calls.find((c) => c.path === '/api/subscribers' && c.method === 'POST');
  assert.equal(up.body.fields.team_age_group, 'mixed');
  assert.equal(up.body.fields.language, 'en');
  assert.equal(up.body.fields.lead_source, 'bxby');
  assert.equal(up.body.fields.company, 'script HC /script Lions');
  assert.equal(up.body.fields.team_players, 16);
  assert.equal(clean('a\u0000<b>\n c'), 'a b c');
});

test('no email sender set up: still kept and listed, and the answer says so', async () => {
  const w = fakeWorld();
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(), env: { MAILERLITE_API_TOKEN: 'ml-token' } });
  const res = await h(...post(GOOD));
  assert.deepEqual(await res.json(), { ok: true, notified: false, listed: true });
  assert.equal(w.calls.filter((c) => c.host === 'api.resend.com').length, 0);
});

test('the list group is missing or MailerLite is down: the owner still gets the email', async () => {
  for (const world of [fakeWorld({ group: false }), fakeWorld({ mlOk: false })]) {
    const h = makeHandler({ fetchImpl: world.fetchImpl, store: memStore(), env: ENV });
    const res = await h(...post(GOOD));
    assert.deepEqual(await res.json(), { ok: true, notified: true, listed: false });
  }
});

test('someone who unsubscribed is never re-activated, but the owner still hears about the team', async () => {
  const w = fakeWorld({ subscribers: { 'jan@example.com': { id: 's9', status: 'unsubscribed', groups: [] } } });
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(), env: ENV });
  const res = await h(...post(GOOD));
  assert.deepEqual(await res.json(), { ok: true, notified: true, listed: false });
  assert.equal(w.calls.filter((c) => c.path === '/api/subscribers' && c.method === 'POST').length, 0);
});

test('an existing active subscriber keeps their status and language', async () => {
  const w = fakeWorld({ subscribers: { 'jan@example.com': { id: 's9', status: 'active', groups: [] } } });
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(), env: ENV });
  await h(...post(GOOD));
  const up = w.calls.find((c) => c.path === '/api/subscribers' && c.method === 'POST');
  assert.equal('status' in up.body, false);
  assert.equal('language' in up.body.fields, false);
});

test('everything down: the page is told, so it can show the email address', async () => {
  const w = fakeWorld({ resendOk: false, mlOk: false });
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(true), env: ENV });
  const res = await h(...post(GOOD));
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'not_delivered');
});

test('the storage being down never blocks a real request', async () => {
  const w = fakeWorld();
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(true), env: ENV });
  const res = await h(...post(GOOD));
  assert.deepEqual(await res.json(), { ok: true, notified: true, listed: true });
});

test(`more than ${PER_IP_PER_HOUR} requests an hour from one connection are refused`, async () => {
  const w = fakeWorld();
  const h = makeHandler({ fetchImpl: w.fetchImpl, store: memStore(), env: ENV, now: () => 1765000000000 });
  for (let i = 0; i < PER_IP_PER_HOUR; i++) assert.equal((await h(...post({ ...GOOD, team: `Team ${i}` }))).status, 200);
  assert.equal((await h(...post(GOOD))).status, 429);
  assert.equal((await h(...post(GOOD, '9.9.9.9'))).status, 200);
});
