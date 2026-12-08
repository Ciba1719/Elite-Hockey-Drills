// The site's fonts, served from the site itself (nothing is loaded from Google when a page opens).
//
//   node _build_fonts.mjs
//
// Asks Google Fonts once, here on this computer, for the exact font lists the pages used to ask
// for, downloads the font files into assets/fonts/ and writes one small stylesheet per list.
// Pages link the stylesheet; visitors' browsers only ever talk to elitehockeydrills.com.
//
// Each list below is exactly what that group of pages loaded from Google before 8 Dec 2026, so
// every page keeps the look it had (a heavier or lighter weight than a page asked for would
// change how its bold text is drawn). To add a weight or a family: change the list, run this
// again, commit assets/fonts/. Never add a fonts.googleapis.com link to a page.
//
//   fonts.css                 the whole site: home, library, exercises, articles, legal pages,
//                             the $79 program pages, buy / welcome / restore
//   breakaway.css             BREAKAWAY in en, cs, sv, de, fi: sales page, the program itself,
//                             thank-you / redeem / gift-card pages
//   breakaway-ru.css          BREAKAWAY sales page in Russian (Oswald instead of Bebas Neue)
//   breakaway-ru-program.css  BREAKAWAY program, thank-you / redeem / gift-card pages in Russian
//
// Russian headings on the rest of the site: assets/ru-display.css adds Cyrillic letters under
// the same family names (two more files in assets/fonts/, not made by this script).
// All families are under the SIL Open Font License 1.1 (texts in assets/fonts/licenses/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'assets', 'fonts');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SETS = {
  'fonts.css': 'family=Bebas+Neue&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@300;400;500;600;700',
  'breakaway.css': 'family=Bebas+Neue&family=Inter+Tight:wght@400;500;600;700;800',
  'breakaway-ru.css': 'family=Oswald:wght@500;600;700&family=Inter+Tight:wght@400;500;600;700;800',
  'breakaway-ru-program.css': 'family=Oswald:wght@500;600&family=Inter+Tight:wght@400;500;600;700;800',
};
const LICENSES = { 'bebas-neue': 'bebasneue', 'instrument-serif': 'instrumentserif', 'inter-tight': 'intertight', oswald: 'oswald', 'cormorant-garamond': 'cormorantgaramond' };

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const get = async (url, as) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return as === 'text' ? r.text() : Buffer.from(await r.arrayBuffer());
};

// 1. Google's stylesheets, one per list.
const sheets = {};
for (const [name, query] of Object.entries(SETS)) {
  const css = await get(`https://fonts.googleapis.com/css2?${query}&display=swap`, 'text');
  const blocks = [...css.matchAll(/\/\* ([a-z0-9-]+) \*\/\s*(@font-face \{[^}]*\})/g)].map((m) => {
    const body = m[2];
    const pick = (re) => (body.match(re) || [])[1];
    return { subset: m[1], body, family: pick(/font-family: '([^']+)'/), style: pick(/font-style: (\w+)/), weight: pick(/font-weight: (\d+)/), url: pick(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/) };
  });
  if (!blocks.length || blocks.some((b) => !b.family || !b.url || !b.weight)) throw new Error(`${name}: could not read Google's stylesheet`);
  if ((css.match(/@font-face/g) || []).length !== blocks.length) throw new Error(`${name}: some font rules were not understood`);
  sheets[name] = blocks;
}

// 2. One local file per Google file. A file shared by several weights is a variable font: no weight in its name.
const weightsOf = new Map();
for (const b of Object.values(sheets).flat()) weightsOf.set(b.url, (weightsOf.get(b.url) || new Set()).add(b.weight));
const fileOf = new Map(), taken = new Map();
for (const b of Object.values(sheets).flat()) {
  if (fileOf.has(b.url)) continue;
  const one = weightsOf.get(b.url).size === 1;
  const file = `${slug(b.family)}${b.style === 'italic' ? '-italic' : ''}${one ? `-${b.weight}` : ''}-${b.subset}.woff2`;
  if (taken.has(file)) throw new Error(`two different Google files would both be called ${file}`);
  taken.set(file, b.url); fileOf.set(b.url, file);
}
fs.mkdirSync(path.join(DIR, 'licenses'), { recursive: true });
let bytes = 0;
for (const [url, file] of fileOf) {
  const buf = await get(url);
  if (buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`${file}: not a font file`);
  fs.writeFileSync(path.join(DIR, file), buf);
  bytes += buf.length;
}
console.log(`${fileOf.size} font files, ${(bytes / 1024).toFixed(0)} KB`);

// 3. The stylesheets: Google's own rules, pointing at our files.
for (const [name, blocks] of Object.entries(sheets)) {
  const rules = blocks.map((b) => `/* ${b.subset} */\n${b.body.replace(b.url, `/assets/fonts/${fileOf.get(b.url)}`)}`).join('\n');
  if (/fonts\.g(static|oogleapis)\.com/.test(rules)) throw new Error(`${name}: a Google address is left`);
  const families = [...new Set(blocks.map((b) => b.family))].join(', ');
  fs.writeFileSync(path.join(DIR, name), `/* ${families}: served from this site, not from Google.\n   Written by _build_fonts.mjs (the list for this file is at the top of that script). Do not edit by hand. */\n${rules}\n`);
  console.log(`${name}: ${blocks.length} rules (${families})`);
}

// 4. The licence texts that must travel with the fonts.
for (const [fam, dir] of Object.entries(LICENSES)) {
  try {
    fs.writeFileSync(path.join(DIR, 'licenses', `${fam}-OFL.txt`), await get(`https://raw.githubusercontent.com/google/fonts/main/ofl/${dir}/OFL.txt`, 'text'));
  } catch (e) { console.log(`licence for ${fam} not fetched: ${e.message}`); }
}
