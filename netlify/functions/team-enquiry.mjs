// POST /api/team-enquiry -> a coach or club asks for a team plan (/teams page, 2026-12-05).
//
// Three things happen with every enquiry, each on its own so one failing never
// loses the lead:
//   1. it is kept in Netlify Blobs (store "team-enquiry", key enq-<time>-<hash>),
//   2. the owner gets an email through Resend (RESEND_API_KEY, same sender as the
//      paid-program emails), with the coach as reply-to,
//   3. the coach is added to the MailerLite group "team-enquiries" with the team
//      details (same server-side token as /api/subscribe), when that group exists.
// The page tells the coach the request was sent as soon as one of them worked.
// Texts and prices live in _build_teams_page.mjs; details: HockeyAPP/docs/TEAMS_PAGE.md.
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';

export const config = { path: '/api/team-enquiry' };

const MAILERLITE_API = 'https://connect.mailerlite.com/api';
export const GROUP_NAME = 'team-enquiries';
export const LANGS = ['en', 'cs', 'sv', 'de', 'fi', 'ru'];
export const AGE_GROUPS = ['u11', 'u14', 'u18', 'adult', 'mixed'];
export const PER_IP_PER_HOUR = 5;
export const MAX_PLAYERS = 2000;
const OWNER_EMAIL = 'elitehockeydrills@gmail.com';
const EMAIL_FROM = 'Elite Hockey Drills <access@elitehockeydrills.com>';

const isEmail = (s) => typeof s === 'string' && s.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 32);
// Values land in an email and in MailerLite fields: no markup, no control characters.
export const clean = (s, max = 250) => {
  const str = String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  return str.length > max ? `${str.slice(0, max - 1).trimEnd()}…` : str;
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export function makeHandler({
  fetchImpl = (...a) => fetch(...a),
  store = () => getStore({ name: 'team-enquiry', consistency: 'strong' }),
  env = process.env,
  now = () => Date.now(),
} = {}) {
  const ml = (path, init = {}) => fetchImpl(`${MAILERLITE_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.MAILERLITE_API_TOKEN}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init.headers || {}),
    },
  });

  // 2. Email to the owner. Returns true when Resend accepted it.
  async function notifyOwner(e) {
    if (!env.RESEND_API_KEY) return false;
    const lines = [
      `Team / club: ${e.team}`,
      `Players: ${e.players}`,
      `Age group: ${e.ageGroup}`,
      `Country: ${e.country || '-'}`,
      `Contact: ${e.name || '-'} <${e.email}>`,
      `Page language: ${e.lang}`,
      `Came from: ${e.src}`,
      '',
      e.message ? `Message: ${e.message}` : 'No message.',
      '',
      'Reply to this email to answer the coach directly.',
    ];
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [env.TEAM_ENQUIRY_TO || OWNER_EMAIL],
        reply_to: e.email,
        subject: `Team enquiry: ${e.team} (${e.players} players)`,
        text: lines.join('\n'),
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text().catch(() => '')}`);
    return true;
  }

  // 3. MailerLite group "team-enquiries". Returns true when the coach is in it.
  async function addToList(e) {
    if (!env.MAILERLITE_API_TOKEN) return false;
    const gRes = await ml(`/groups?filter[name]=${encodeURIComponent(GROUP_NAME)}&limit=50`);
    if (!gRes.ok) throw new Error(`groups lookup failed (${gRes.status})`);
    const group = ((await gRes.json()).data || []).find((g) => g.name === GROUP_NAME);
    if (!group) { console.error(`[team-enquiry] MailerLite group "${GROUP_NAME}" not found`); return false; }
    // Someone who unsubscribed (or bounced) stays that way: never re-activate them.
    const before = await ml(`/subscribers/${encodeURIComponent(e.email)}`);
    const existing = before.ok ? (await before.json()).data : null;
    if (existing && existing.status && existing.status !== 'active') return false;
    const fields = {
      company: e.team,
      country: e.country,
      team_players: e.players,
      team_age_group: e.ageGroup,
      team_message: e.message,
      lead_source: e.src, // "source" is reserved in MailerLite
    };
    if (e.name) fields.name = e.name;
    if (!existing) fields.language = e.lang;
    const sRes = await ml('/subscribers', {
      method: 'POST',
      body: JSON.stringify({ email: e.email, fields, groups: [group.id], ...(existing ? {} : { status: 'active' }) }),
    });
    if (!sRes.ok) throw new Error(`MailerLite upsert failed (${sRes.status}): ${await sRes.text().catch(() => '')}`);
    return true;
  }

  return async (req, context) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
    if (!body || typeof body !== 'object') return json({ error: 'bad_request' }, 400);

    // Hidden field no person fills in: answer "sent" and do nothing.
    if (clean(body.website)) return json({ ok: true });

    const email = String(body.email || '').trim().toLowerCase();
    if (!isEmail(email)) return json({ error: 'invalid_email' }, 400);
    const team = clean(body.team, 120);
    if (!team) return json({ error: 'missing_team' }, 400);
    const players = Math.floor(Number(body.players));
    if (!(players >= 1 && players <= MAX_PLAYERS)) return json({ error: 'invalid_players' }, 400);

    const enquiry = {
      email,
      team,
      players,
      name: clean(body.name, 80),
      ageGroup: AGE_GROUPS.includes(body.ageGroup) ? body.ageGroup : 'mixed',
      country: clean(body.country, 60),
      message: clean(body.message, 1000),
      lang: LANGS.includes(body.lang) ? body.lang : 'en',
      src: String(body.src || 'teams').replace(/[^\w-]/g, '').slice(0, 40) || 'teams',
      at: new Date(now()).toISOString(),
    };

    // Rate limit per connection (hashed, kept one hour).
    const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
    const hourKey = `ip-${sha(ip)}-${Math.floor(now() / 3600000)}`;
    let s = null;
    try {
      s = store();
      const count = Number(await s.get(hourKey)) || 0;
      if (count >= PER_IP_PER_HOUR) return json({ error: 'rate_limited' }, 429);
      await s.set(hourKey, String(count + 1));
    } catch (e) {
      console.error(`[team-enquiry] rate-limit store: ${e?.message || e}`); // never block a real request on it
    }

    let kept = false;
    try {
      await (s || store()).set(`enq-${now()}-${sha(email + team).slice(0, 8)}`, JSON.stringify(enquiry));
      kept = true;
    } catch (e) {
      console.error(`[team-enquiry] keep: ${e?.message || e}`);
    }
    let notified = false;
    try { notified = await notifyOwner(enquiry); } catch (e) { console.error(`[team-enquiry] notify: ${e?.message || e}`); }
    let listed = false;
    try { listed = await addToList(enquiry); } catch (e) { console.error(`[team-enquiry] list: ${e?.message || e}`); }

    console.log(`[team-enquiry] ${enquiry.players} players, ${enquiry.ageGroup}, ${enquiry.lang}, kept:${kept} notified:${notified} listed:${listed}`);
    // Nothing worked: say so, and the page shows the email address instead.
    if (!kept && !notified && !listed) return json({ error: 'not_delivered' }, 502);
    return json({ ok: true, notified, listed });
  };
}

export default makeHandler();
