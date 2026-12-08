// POST /api/breakaway-hit  { lang, src } -> adds one to the count of BREAKAWAY sales page opens.
// A plain count per hour, page language and link tag. No cookie, no IP address, nothing about
// the visitor is kept (the privacy pages say so in section 10). The owner's morning summary
// reads the counts through /api/breakaway-sales to see which links bring people to the page.
// Google Analytics counts visits too, but for visitors in Europe only after they say OK, so on
// its own it misses most of Europe.
import { getStore } from '@netlify/blobs';
import { pickLang, cleanSrc } from '../lib/breakaway.mjs';

export const config = { path: '/api/breakaway-hit' };

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor|curl|wget|python|facebookexternalhit|whatsapp|telegram/i;
const MAX_TAGS = 600; // per day: a flood of made-up link tags cannot grow the record without end
export const dayKey = (ms) => `d:${new Date(ms).toISOString().slice(0, 10)}`;

// One record per day (UTC): { "<hour>|<lang>|<src>": count }. Two visitors in the same instant
// would overwrite each other, so the write only goes through if the record has not changed since
// it was read; otherwise read again and retry.
export async function addHit(store, { lang, src, now = Date.now() }) {
  const key = dayKey(now);
  const hour = new Date(now).toISOString().slice(11, 13);
  for (let i = 0; i < 5; i++) {
    const cur = await store.getWithMetadata(key, { type: 'json' }).catch(() => null);
    const data = cur?.data && typeof cur.data === 'object' ? cur.data : {};
    let tag = `${hour}|${lang}|${src}`;
    if (!(tag in data) && Object.keys(data).length >= MAX_TAGS) tag = `${hour}|${lang}|other`;
    data[tag] = (data[tag] || 0) + 1;
    const r = await store.setJSON(key, data, cur?.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (!r || r.modified !== false) return true;
  }
  return false;
}

export function makeHandler({ store = () => getStore({ name: 'breakaway-hits', consistency: 'strong' }), now = () => Date.now() } = {}) {
  return async (req) => {
    const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    if (req.method !== 'POST') return new Response('POST only', { status: 405 });
    if (BOT.test(req.headers.get('user-agent') || '')) return done();
    // Only our own pages count: the request has to come from a page of this site.
    let from = '';
    try { from = new URL(req.headers.get('origin') || req.headers.get('referer') || '').host; } catch { /* no sender */ }
    if (!from || from !== new URL(req.url).host) return done();
    let body;
    try {
      const text = await req.text();
      if (!text || text.length > 300) return done();
      body = JSON.parse(text);
    } catch { return done(); }
    try {
      await addHit(store(), { lang: pickLang(body?.lang), src: cleanSrc(body?.src), now: now() });
    } catch (e) { console.error('[breakaway-hit]', e.message); }
    return done();
  };
}

export default makeHandler();
