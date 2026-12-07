// GET /api/breakaway-ics?start=2026-12-19&lang=en -> a calendar file with every BREAKAWAY
// session and the Day 42 retest on its day (all-day events, a reminder at 9:00), counted from
// the player's first day. Phones open it straight in their calendar app.
// Uses only what the public sales page already shows: session names and which day they fall on.
import { LANGS, pickLang } from '../lib/breakaway.mjs';
import PROGRAM from '../lib/breakaway-i18n/page/program.mjs';

export const config = { path: '/api/breakaway-ics' };
const SITE = 'https://elitehockeydrills.com';

const two = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}`;
const text = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Calendar files want lines of at most 75 bytes; longer ones continue on the next line after a space.
function fold(line) {
  const out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > 73) { out.push(cur); cur = ' '; bytes = 1; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n');
}

export function build(startIso, lang, { program = PROGRAM, stamp = new Date() } = {}) {
  const g = program[lang] || program.en;
  const [y, m, d] = startIso.split('-').map(Number);
  const first = Date.UTC(y, m - 1, d);
  const link = `${SITE}/breakaway/program?lang=${lang}`;
  const dt = `${ymd(stamp)}T${two(stamp.getUTCHours())}${two(stamp.getUTCMinutes())}${two(stamp.getUTCSeconds())}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Elite Hockey Drills//BREAKAWAY//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:BREAKAWAY'];
  for (const [i, info] of Object.entries(g.days).map(([k, v]) => [Number(k), v]).sort((a, b) => a[0] - b[0])) {
    const day = new Date(first + i * 864e5), next = new Date(first + (i + 1) * 864e5);
    const title = info.r ? `${g.w.retest} · ${g.w.day} 42` : `${g.w.session} ${info.n}: ${g.sessions[info.s].t}`;
    const about = info.r ? `${g.w.day} 42` : `${g.w.week} ${info.w} · ${g.w.session} ${info.n}`;
    lines.push('BEGIN:VEVENT', `UID:breakaway-day${i + 1}@elitehockeydrills.com`, `DTSTAMP:${dt}`,
      `DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(next)}`,
      `SUMMARY:${text(`BREAKAWAY · ${title}`)}`, `DESCRIPTION:${text(`${about}\n${link}`)}`, `URL:${link}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(`BREAKAWAY · ${title}`)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export default async (req) => {
  const url = new URL(req.url);
  const start = url.searchParams.get('start') || '';
  const lang = LANGS.includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : pickLang(url.searchParams.get('lang'));
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(start) && !Number.isNaN(Date.parse(`${start}T00:00:00Z`));
  if (!ok) return new Response('start=YYYY-MM-DD is needed', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(build(start, lang), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="breakaway.ics"', 'Cache-Control': 'public, max-age=300' },
  });
};
