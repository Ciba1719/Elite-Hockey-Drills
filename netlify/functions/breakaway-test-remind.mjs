// Runs every hour on the live site (a Netlify scheduled function; it has no web address).
// Sends the reminders that follow the free Day 1 test: see netlify/lib/breakaway-test.mjs.
//
// For every address that asked for the test (store "breakaway-test", lead:<email>):
//   - 45 days after asking, the address is deleted;
//   - if a reminder is due today (r1 after the test, r2 the day before the Christmas price ends)
//     and it is between 09:00 and 20:00 where that person is, it is sent. Once each.
//   - nobody who stopped the emails (off:<email>) and nobody who bought BREAKAWAY gets one.
//
// Reminders STOPPED 2026-12-21 (owner): the live job only deletes addresses after 45 days.
// Switch it off without a deploy: set BREAKAWAY_TEST_OFF=1 on Netlify.
// Is it alive: https://elitehockeydrills.com/api/breakaway-test (time of the last run).
import { getStore } from '@netlify/blobs';
import { ID, pickLang } from '../lib/breakaway.mjs';
import { sendCoachEmail } from '../lib/breakaway-coach.mjs';
import { KEEP, remindDue, remindMail, stopLinkFor } from '../lib/breakaway-test.mjs';

export const config = { schedule: '@hourly' };

const MAX_SENDS = 40; // per run
const BUDGET = 22000; // ms; the function may run for 30 s
const SITE = 'https://elitehockeydrills.com';

async function short(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeRun({
  env = process.env,
  stores = () => ({ buyers: getStore('buyers'), test: getStore({ name: 'breakaway-test', consistency: 'strong' }) }),
  fetchImpl = fetch,
  pause = 600, // ms between two sends
  remind = true, // false: only the 45-day clean-up runs, no reminder is sent
} = {}) {
  return async (now = Date.now()) => {
    const out = { t: new Date(now).toISOString(), ok: true, leads: 0, due: 0, sent: 0, removed: 0, errors: 0, note: '' };
    const t0 = Date.now();
    const { buyers, test } = stores();
    const finish = async () => { try { await test.setJSON('beat', out); } catch (e) { console.error('[breakaway-test-remind] beat', e.message); } return out; };
    if (env.BREAKAWAY_TEST_OFF === '1') { out.note = 'switched off'; return finish(); }
    if (!env.RESEND_API_KEY || !env.COOKIE_SECRET) { out.ok = false; out.note = 'not configured'; return finish(); }

    let keys;
    try { keys = (await test.list({ prefix: 'lead:' })).blobs.map((b) => b.key).sort(); } catch (e) {
      console.error('[breakaway-test-remind] list', e.message);
      out.ok = false; out.errors += 1; out.note = 'could not list the addresses';
      return finish();
    }
    out.leads = keys.length;
    const origin = env.SITE_URL || SITE;
    // The list starts at a different address every hour, so if time ever runs out, nobody is always last.
    const turn = keys.length ? Math.floor(now / 3600e3) % keys.length : 0;
    const order = keys.slice(turn).concat(keys.slice(0, turn));

    for (const key of order) {
      if (out.sent >= MAX_SENDS || Date.now() - t0 > BUDGET) { out.note = 'not everything done this hour, the rest next hour'; break; }
      const email = key.slice('lead:'.length);
      try {
        const lead = await test.get(key, { type: 'json' });
        if (!lead || !email.includes('@')) continue;
        if (now - (lead.t || 0) > KEEP) {
          await test.delete(key);
          await test.delete(`off:${email}`).catch(() => {});
          out.removed += 1;
          continue;
        }
        if (!remind) continue;
        const id = remindDue(lead, now);
        if (!id) continue;
        if (await test.get(`off:${email}`)) continue;
        if (await buyers.get(`buyer:${email}:${ID}`).catch(() => null)) continue; // bought it: nothing left to say
        out.due += 1;

        // written BEFORE sending: if anything breaks in between, one email is lost, never sent twice
        lead.sent = { ...(lead.sent || {}), [id]: now };
        await test.setJSON(key, lead);
        const lang = pickLang(lead.lang);
        const stopLink = await stopLinkFor(env.COOKIE_SECRET, origin, lang, email);
        const mail = remindMail({ lang, id, origin, stopLink, now });
        try {
          await sendCoachEmail({ to: email, mail, stopLink, key: `bk-test/${await short(email)}/${id}`, fetchImpl, apiKey: env.RESEND_API_KEY });
          out.sent += 1;
        } catch (e) {
          delete lead.sent[id]; // not sent: free it, the next hour tries again
          await test.setJSON(key, lead).catch(() => {});
          throw e;
        }
        if (pause) await new Promise((r) => setTimeout(r, pause));
      } catch (e) {
        out.ok = false; out.errors += 1;
        console.error('[breakaway-test-remind]', e.message);
      }
    }
    return finish();
  };
}

export default async () => {
  // Owner 2026-12-21: cancel everything scheduled about BREAKAWAY. Reminders stopped; addresses are still deleted after 45 days.
  const out = await makeRun({ remind: false })();
  console.log('[breakaway-test-remind]', JSON.stringify(out));
  return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
