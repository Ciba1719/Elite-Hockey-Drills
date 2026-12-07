// Runs every hour on the live site (a Netlify scheduled function; it has no web address).
// Sends the BREAKAWAY weekly emails that are due right now: see netlify/lib/breakaway-coach.mjs.
//
// For every BREAKAWAY buyer it reads the saved progress (their own, and their gift code's), and if
// today is Day 1, the first day of weeks 2–6 or Day 42 for that player, and it is between 08:00 and
// 21:00 where the player is, it sends that one email. Once: a record of what was sent is kept in
// the "breakaway-coach" store (sent:<email>), and nobody gets two emails within 20 hours.
// Buyers who stopped the emails (off:<email>, set at /breakaway/emails) get none.
// No first day picked = none of those; instead ONE reminder, three days after buying, to pick a day
// (not if they stopped the emails, and not if they already train without a first day).
//
// Switch everything off without a deploy: set BREAKAWAY_COACH_OFF=1 on Netlify.
// Is it alive: https://elitehockeydrills.com/api/breakaway-coach (time of the last run).
import { getStore } from '@netlify/blobs';
import { makeToken } from '../lib/paywall.mjs';
import { ID, pickLang, programLink, stateKey } from '../lib/breakaway.mjs';
import { mainState, due, coachMail, sendCoachEmail, pickDue, pickMail, STOP_PREFIX } from '../lib/breakaway-coach.mjs';

export const config = { schedule: '@hourly' };

const YEAR = 60 * 60 * 24 * 365;
const GAP = 20 * 3600 * 1000; // never two emails to one buyer within 20 hours
const MAX_SENDS = 40; // per run
const BUDGET = 22000; // ms; the function may run for 30 s
const READ_BUDGET = 12000; // ms of that for finding who is due
const SITE = 'https://elitehockeydrills.com';

async function short(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeRun({
  env = process.env,
  stores = () => ({
    buyers: getStore('buyers'),
    state: getStore({ name: 'breakaway-state', consistency: 'strong' }),
    coach: getStore({ name: 'breakaway-coach', consistency: 'strong' }),
  }),
  fetchImpl = fetch,
  pause = 600, // ms between two sends
} = {}) {
  return async (now = Date.now()) => {
    const out = { t: new Date(now).toISOString(), ok: true, buyers: 0, due: 0, sent: 0, errors: 0, note: '' };
    const t0 = Date.now();
    const { buyers, state, coach } = stores();
    const finish = async () => { try { await coach.setJSON('beat', out); } catch (e) { console.error('[breakaway-coach] beat', e.message); } return out; };
    if (env.BREAKAWAY_COACH_OFF === '1') { out.note = 'switched off'; return finish(); }
    if (!env.RESEND_API_KEY || !env.COOKIE_SECRET) { out.ok = false; out.note = 'not configured'; return finish(); }

    const tail = `:${ID}`;
    let keys;
    try { keys = (await buyers.list({ prefix: 'buyer:' })).blobs.map((b) => b.key).filter((k) => k.endsWith(tail)); } catch (e) {
      console.error('[breakaway-coach] list', e.message);
      out.ok = false; out.errors += 1; out.note = 'could not list buyers';
      return finish();
    }
    out.buyers = keys.length;
    const origin = env.SITE_URL || SITE;

    // 1. who is due right now: reads only, eight buyers at a time. The list starts at a different
    //    buyer every hour, so if time ever runs out, nobody is always last.
    keys.sort();
    const turn = keys.length ? Math.floor(now / 3600e3) % keys.length : 0;
    const order = keys.slice(turn).concat(keys.slice(0, turn));
    const late = () => Date.now() - t0 > READ_BUDGET;
    const todo = [];
    let next = 0;
    let unread = 0;
    await Promise.all(Array.from({ length: Math.min(8, order.length) }, async () => {
      while (next < order.length) {
        const key = order[next];
        next += 1;
        if (late()) { unread += 1; continue; }
        const email = key.slice('buyer:'.length, -tail.length);
        try {
          const rec = await buyers.get(key, { type: 'json' });
          if (!rec || !email.includes('@')) continue;
          const lang = pickLang(rec.lang);
          const [own, gift] = await Promise.all([
            state.get(await stateKey(email.toLowerCase()), { type: 'json' }),
            rec.code ? state.get(await stateKey(`code:${rec.code}`), { type: 'json' }) : null,
          ]);
          const main = mainState(own, gift);
          const item = main && due(main.s, lang, now);
          if (item) todo.push({ email, lang, main, item });
          else if (!main && pickDue(rec, own, gift, lang, now)) todo.push({ email, lang, pick: { level: (own || gift || {}).level, code: rec.code } });
        } catch (e) {
          out.ok = false; out.errors += 1;
          console.error('[breakaway-coach] read', e.message);
        }
      }
    }));
    out.due = todo.length;
    if (unread) out.note = `${unread} buyers not looked at this hour`;

    // 2. send, one after another
    for (const { email, lang, main, item, pick } of todo) {
      if (out.sent >= MAX_SENDS || Date.now() - t0 > BUDGET) { out.note = 'not everything sent this hour, the rest next hour'; break; }
      try {
        if (await coach.get(`off:${email}`)) continue;

        const logKey = `sent:${email}`;
        const log = (await coach.get(logKey, { type: 'json' })) || {};
        if (!log.sent) log.sent = {};
        const id = pick ? 'pick' : `${item.id}@${main.s.start}`;
        if (log.sent[id]) continue;
        if (log.last && now - log.last < GAP) continue;
        const before = log.last || 0;
        // written BEFORE sending: if anything breaks in between, one email is lost, never sent twice
        log.sent[id] = now; log.last = now;
        await coach.setJSON(logKey, log);

        const stopLink = `${origin}/breakaway/emails?l=${lang}&t=${await makeToken(env.COOKIE_SECRET, STOP_PREFIX + email, YEAR * 10)}`;
        // the buyer's own progress: their forever link. The gift code's progress: a plain link,
        // which opens on the phone where the code was typed (the email says so).
        const link = !pick && main.who === 'gift' ? `${origin}/breakaway/program?lang=${lang}` : programLink(origin, lang, await makeToken(env.COOKIE_SECRET, email, YEAR * 10));
        const mail = pick ? pickMail({ lang, level: pick.level, code: pick.code, link, stopLink }) : coachMail({ lang, item, state: main.s, who: main.who, link, stopLink });
        try {
          await sendCoachEmail({ to: email, mail, stopLink, key: `bk-coach/${await short(email)}/${id}`, fetchImpl, apiKey: env.RESEND_API_KEY });
          out.sent += 1;
        } catch (e) {
          delete log.sent[id]; log.last = before; // not sent: free it, the next hour tries again
          await coach.setJSON(logKey, log).catch(() => {});
          throw e;
        }
        if (pause) await new Promise((r) => setTimeout(r, pause));
      } catch (e) {
        out.ok = false; out.errors += 1;
        console.error('[breakaway-coach]', e.message);
      }
    }
    return finish();
  };
}

export default async () => {
  const out = await makeRun()();
  console.log('[breakaway-coach]', JSON.stringify(out));
  return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
