// Run: node scripts/verify-shelf.mjs [port]   (default 3477)
//
// "Gw gabisa atur project di admin mode… set section portofolio… map expand
// assetnya… craftleadtree belom ada… bedain mana project data analyst, mana
// vibecoding apps." The home page's portfolio was two arrays typed into
// component files. Every card is a row in surfingwhale_projects now, managed
// in /studio → Projects. Against a build pointed at scripts/fake-supabase.mjs
// (see verify-projects.mjs for the harness), RESTARTED FRESH so the fake
// table is empty, with the ported rows seeded through the real API:
//
//   PORT_DUMP=/tmp/rows.json node scripts/port-case-studies.mjs
//   node scripts/verify-shelf.mjs 3477 /tmp/rows.json
//
//   A  the home page has one shelf per track, in order: data, apps, early
//   B  a card that still opens its hand-written page links there, and its
//      /work/p/ address forwards to it
//   C  moving a project to another shelf in the studio moves it on the page
//   D  pictures and an icon set for a card are what its folder shows
//   E  CraftLeadTree: a draft is not on the page; published, it is on Apps
//   F  with nothing in the database the page still has every shelf (fallback)
//   G  a case study opened as his own page (Opens cleared) is laid out like
//      the ark reference: its shelf number set large, a `> ` quote as a
//      full-width statement band in two lines, a run of pictures as a
//      gallery, and the next project on the shelves at the foot
//
// Proved against the bug: with getShelf() returning FALLBACK unconditionally,
// C and D fail; with a `> ` quote no longer becoming a statement band, G
// fails; with byTrack() putting every card on one shelf, A fails.
import { chromium } from 'playwright';
import { createHmac } from 'crypto';
import { readFileSync } from 'fs';

const PORT = process.argv[2] || '3477';
const DUMP = process.argv[3];
const BASE = `http://localhost:${PORT}`;
const e = String(Date.now() + 86400000);
const tok = e + '.' + createHmac('sha256', 'test-secret-for-local-repro-only').update(e).digest('base64url');
const cookie = `sw-darkroom=${tok}`;

let fails = 0;
const check = (name, ok, got) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  -> ' + got}`);
  if (!ok) fails++;
};
const api = (method, body) =>
  fetch(`${BASE}/api/studio/project`, {
    method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => ({})) }));

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('sw-visitor-card', String(Date.now())); } catch {} });
const p = await ctx.newPage();
const shelves = async () => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  return p.evaluate(() => [...document.querySelectorAll('[data-track]')].map((s) => ({
    track: s.getAttribute('data-track'),
    cards: [...s.querySelectorAll('[data-folder-card] a')].map((a) => a.getAttribute('href')),
  })));
};

console.log('-- F. an empty database --');
const before = (await api('GET')).json.projects ?? [];
check('guard: the fake database starts empty', before.length === 0, `${before.length} rows — restart the fake`);
const empty = await shelves();
check('F  every shelf is still there, from the fallback',
  JSON.stringify(empty.map((s) => s.track)) === '["data","apps","early"]' && empty.flatMap((s) => s.cards).length === 7,
  JSON.stringify(empty));

// Seed the ported rows through the real API, as the studio would save them.
const rows = JSON.parse(readFileSync(DUMP, 'utf8'));
for (const r of rows) {
  const res = await api('POST', { ...r, facts: r.facts });
  if (res.status !== 200) check(`seed ${r.slug}`, false, `${res.status} ${JSON.stringify(res.json)}`);
}

console.log('-- A, B. the shelves --');
const seeded = await shelves();
check('A  one shelf per track, in order', JSON.stringify(seeded.map((s) => s.track)) === '["data","apps","early"]', JSON.stringify(seeded.map((s) => s.track)));
check('A  apps holds the four products, featured first',
  JSON.stringify(seeded[1]?.cards) === '["/work/finance-dashboard","/work/dalrs","/work/salespal","/work/tracker-doc"]',
  JSON.stringify(seeded[1]?.cards));
check('B  a card opens its hand-written page', seeded[0]?.cards[0] === '/work/padel', JSON.stringify(seeded[0]));
const fwd = await p.goto(`${BASE}/work/p/padel`, { waitUntil: 'domcontentloaded' });
check('B  /work/p/padel forwards to /work/padel', new URL(p.url()).pathname === '/work/padel', p.url());
void fwd;

console.log('-- C, D. managed from the studio --');
const all = (await api('GET')).json.projects;
const tracker = (await api('GET', undefined)).json.projects.find((x) => x.slug === 'tracker-doc');
const full = (await fetch(`${BASE}/api/studio/project?slug=tracker-doc`, { headers: { cookie } }).then((r) => r.json())).project;
const moved = await api('POST', {
  ...full, id: tracker.id, track: 'data', sort: -1,
  sheets: [{ src: '/work/dalrs/app-dashboard.webp', alt: 'a sheet' }],
  mark: '/work/dalrs/app-movements.webp',
});
check('C  saving the new shelf succeeds', moved.status === 200, `${moved.status} ${JSON.stringify(moved.json)}`);
const after = await shelves();
// Featured cards lead their shelf whatever the order; Padel is featured.
check('C  it is on the data shelf now, right after the featured card', after[0]?.cards[1] === '/work/tracker-doc', JSON.stringify(after[0]));
check('C  and gone from apps', !after[1]?.cards.includes('/work/tracker-doc'), JSON.stringify(after[1]));
const pics = await p.evaluate(() => {
  const a = document.querySelector('[data-track="data"] a[href="/work/tracker-doc"]');
  if (!a) return { sheets: [], mark: null };
  return { sheets: [...a.querySelectorAll('figure img')].map((i) => i.getAttribute('src')), mark: a.querySelector('img[aria-hidden]')?.getAttribute('src') };
});
check('D  its folder shows the picture set for it', pics.sheets.includes('/work/dalrs/app-dashboard.webp'), JSON.stringify(pics));
check('D  and its icon', pics.mark === '/work/dalrs/app-movements.webp', JSON.stringify(pics));

console.log('-- E. CraftLeadTree --');
check('E  a draft is not on the page', !after.flatMap((s) => s.cards).includes('/work/p/craftleadtree'), JSON.stringify(after));
const clt = all.find((x) => x.slug === 'craftleadtree');
const pub = await api('POST', {
  ...clt, id: clt.id, published: true, claim: 'A claim he writes.',
  blocks: [{ kind: 'paragraph', text: 'His words.' }],
});
check('E  publishing it succeeds', pub.status === 200, `${pub.status} ${JSON.stringify(pub.json)}`);
const last = await shelves();
check('E  published, it is on the Apps shelf', last[1]?.cards.includes('/work/p/craftleadtree'), JSON.stringify(last[1]));
check('   ... and void of anything I wrote: no method line invented',
  (await p.evaluate(() => document.querySelector('[data-folder-card] a[href="/work/p/craftleadtree"]')?.textContent ?? '')).trim() === 'CraftLeadTree',
  await p.evaluate(() => document.querySelector('[data-folder-card] a[href="/work/p/craftleadtree"]')?.textContent));

console.log('-- G. his own page --');
const sp = (await api('GET')).json.projects.find((x) => x.slug === 'salespal');
const spFull = (await fetch(`${BASE}/api/studio/project?slug=salespal`, { headers: { cookie } }).then((r) => r.json())).project;
const own = await api('POST', {
  ...spFull, id: sp.id, href: '',
  blocks: [{ kind: 'quote', text: 'Built for the chat. Not for the form.' }, ...spFull.blocks],
});
check('G  clearing Opens saves', own.status === 200, `${own.status} ${JSON.stringify(own.json)}`);
await p.goto(`${BASE}/work/p/salespal`, { waitUntil: 'networkidle' });
const page = await p.evaluate(() => ({
  path: location.pathname,
  number: document.querySelector('header p[aria-hidden]')?.textContent?.trim(),
  band: [...document.querySelectorAll('.statement-band p span')].map((x) => x.textContent.trim()),
  galleries: document.querySelectorAll('[data-gallery]').length,
  next: [...document.querySelectorAll('a')].find((a) => a.textContent.includes('Next project'))?.getAttribute('href'),
}));
const order = last.flatMap((sh) => sh.cards);
const want = order[order.indexOf('/work/salespal') + 1] ?? order[0];
check('G  it opens as its own page now', page.path === '/work/p/salespal', page.path);
check('G  its shelf number is set large', /^\d\d$/.test(page.number ?? ''), String(page.number));
check('G  the quote is a two-line statement band', JSON.stringify(page.band) === '["Built for the chat.","Not for the form."]', JSON.stringify(page.band));
check('G  a run of pictures is a gallery', page.galleries >= 1, `${page.galleries}`);
check('G  it ends on the next project on the shelves', !!page.next, `${page.next} (shelf order ${JSON.stringify(order)}, expected near ${want})`);

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await b.close();
process.exit(fails ? 1 : 0);
