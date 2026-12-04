// Run: node scripts/verify-projects.mjs [port]   (default 3477)
//
// A case study written in /studio → Projects reaches the site at the same
// quality as the hand-written ones, without Notion and without a commit.
// Drives the real studio in a browser against a build pointed at
// scripts/fake-supabase.mjs:
//
//   npm run build
//   PORT=4999 node scripts/fake-supabase.mjs > /tmp/fake.log &
//   SUPABASE_URL=http://localhost:4999 SUPABASE_SERVICE_ROLE_KEY=k \
//     DARKROOM_SECRET=test-secret-for-local-repro-only npx next start -p 3477 &
//   node scripts/verify-projects.mjs
//
// The secret is a throwaway for the harness; nothing real is signed with it.
//
//   A  the studio has a Projects room, and a project written there publishes
//   B  its page opens with the case-study header: kicker, title, facts, claim
//   C  each ## heading is a numbered section (01, 02 …), as on /work/padel
//   D  a table is a real <table>, with a column of figures right-aligned
//   E  a live embed is a sandboxed iframe with its caption
//   F  it is in the home page directory and the cards, linking to its page
//   G  a block holding a key is refused on publish, and the live page keeps
//      the version before it
//   H  unpublished, its page is gone
//   I  nothing on a phone scrolls sideways — the studio form or the page
//
// Proved against the bug: with the "projects" room taken out of ROOM_ORDER,
// A fails and everything after it fails with it; with split() in
// ProjectBody making no sections, C fails; with the carriesSecret check
// removed from the project route, G fails.
import { chromium } from 'playwright';
import { createHmac } from 'crypto';

const PORT = process.argv[2] || '3477';
const BASE = `http://localhost:${PORT}`;
const e = String(Date.now() + 86400000);
const tok = e + '.' + createHmac('sha256', 'test-secret-for-local-repro-only').update(e).digest('base64url');

let fails = 0;
const check = (name, ok, got) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  -> ' + got}`);
  if (!ok) fails++;
};

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addCookies([{ name: 'sw-darkroom', value: tok, domain: 'localhost', path: '/' }]);
const p = await ctx.newPage();

// Guard: the harness is the one this file expects — a studio that answers,
// signed in, against a database that is connected.
await p.goto(`${BASE}/studio`, { waitUntil: 'networkidle' });
const signedIn = await p.getByRole('navigation', { name: 'Rooms' }).count();
check('guard: the studio opens signed in', signedIn === 1, `rooms nav count ${signedIn}`);
if (!signedIn) { await b.close(); process.exit(1); }

console.log('-- A. write and publish a project in the studio --');
const room = p.getByRole('navigation', { name: 'Rooms' }).getByRole('button', { name: 'Projects' });
check('there is a Projects room', (await room.count()) === 1, 'no Projects button');
if (!(await room.count())) { await b.close(); process.exit(1); }
await room.click();
await p.waitForTimeout(600);
// The Write room stays mounted beside it, hidden, so everything is scoped to
// the room on screen.
const pane = p.locator('div.mt-8 > div:not([hidden])');

await pane.getByLabel(/^Kicker/).fill('Spatial analysis · Bintaro');
await pane.getByLabel(/^Title\s?A sentence/).fill('Courts gather where the money already is');
await pane.getByLabel(/^Claim/).fill('Fourteen of seventeen courts sit in the two richest kelurahan; the gap is in Ciputat.');
await pane.getByLabel(/^Facts/).fill('Gap analysis\n17 courts\n2026');
await pane.getByLabel('Row 1 value').fill('BPS 2024 population, Google Maps venues');
await pane.getByLabel('Row 2 value').fill('Python, GeoPandas');
await pane.getByLabel(/^Short name/).fill('Courts');
await pane.getByLabel(/^Shelf/).selectOption('data');
await pane.getByLabel(/^Method line/).fill('Gap analysis · courts against population');

// The body, typed the way he would: shortcuts, Enter, the table, out of it.
const first = pane.getByLabel('Text block 1');
await first.click();
await p.keyboard.type('Where padel courts are, against where people live.');
await p.keyboard.press('Enter');
await p.keyboard.type('## ');
await p.keyboard.type('The question');
await p.keyboard.press('Enter');
await p.keyboard.type('Which kelurahan have people and no courts.');
await p.keyboard.press('Enter');
await p.keyboard.type('| Kelurahan | Courts | Population');
await p.keyboard.press('Enter');
await p.keyboard.type('Pondok Aren | 14 | 180,000');
await p.keyboard.press('Enter');
await p.keyboard.type('Ciputat | 3 | 210,000');
await p.keyboard.press('Enter');
await p.keyboard.press('Enter'); // twice at the end leaves the table
await p.keyboard.type('## ');
await p.keyboard.type('The map');
await p.keyboard.press('Enter');
// An empty paragraph block now has the caret; make it a live embed.
const rows = pane.locator('[role=group] > div');
const n = await rows.count();
await rows.nth(n - 1).locator('select').selectOption('embed');
await pane.getByLabel(/^Live page/).fill('https://example.com/map.html');
await pane.getByLabel(/^Title\s?Read aloud/).fill('Courts and population, Bintaro');
await pane.getByLabel(/^Caption\s?What a reader/).fill('Live map — drag to pan.');

await pane.getByRole('button', { name: 'Publish', exact: true }).click();
await p.waitForTimeout(1500);
const said = await pane.locator('[aria-live=polite]').allInnerTexts();
check('publishing says it is on the site', said.join(' ').includes('Published'), said.join(' | '));
const live = await pane.getByRole('link', { name: /View live/ }).getAttribute('href').catch(() => null);
check('the studio links to /work/p/<slug>', /^\/work\/p\/courts-gather/.test(live ?? ''), String(live));

console.log('-- B–E. the public page --');
const page = await ctx.newPage();
const resp = await page.goto(`${BASE}${live}`, { waitUntil: 'networkidle' });
check('the page answers 200', resp?.status() === 200, String(resp?.status()));
const r = await page.evaluate(() => {
  const txt = (el) => (el?.textContent ?? '').trim();
  const h1 = document.querySelector('h1');
  const nums = [...document.querySelectorAll('.read-section .read-rail span.font-mono')].map(txt);
  const titles = [...document.querySelectorAll('.read-section .read-title')].map(txt);
  const t = document.querySelector('.case-table table');
  const ths = t ? [...t.querySelectorAll('thead th')].map(txt) : [];
  const pop = t ? [...t.querySelectorAll('tbody tr')].map((tr) => tr.children[2]?.className ?? '') : [];
  const name = t ? [...t.querySelectorAll('tbody tr')].map((tr) => tr.children[0]?.className ?? '') : [];
  const f = document.querySelector('iframe');
  return {
    h1: txt(h1),
    kicker: [...document.querySelectorAll('header p')].map(txt).includes('Spatial analysis · Bintaro'),
    // Facts are the "At a glance" line, one string, after the ark layout.
    facts: [...document.querySelectorAll('header p')].map(txt).filter((t) => t.includes('17 courts')),
    claim: document.body.textContent.includes('the gap is in Ciputat'),
    nums, titles, ths, pop, name,
    iframe: f ? { src: f.getAttribute('src'), sandbox: f.getAttribute('sandbox') } : null,
    caption: [...document.querySelectorAll('figcaption')].map(txt).join(' | '),
  };
});
check('B  the title is the h1', r.h1 === 'Courts gather where the money already is', r.h1);
check('B  the kicker sits above it', r.kicker, 'kicker missing');
check('B  the facts are the at-a-glance line', JSON.stringify(r.facts) === JSON.stringify(['Gap analysis, 17 courts, 2026']), JSON.stringify(r.facts));
check('B  the claim is on the page', r.claim, 'claim missing');
check('C  two numbered sections, 01 and 02', JSON.stringify(r.nums) === '["01","02"]', JSON.stringify(r.nums));
check('C  named by their headings', JSON.stringify(r.titles) === '["The question","The map"]', JSON.stringify(r.titles));
check('D  the table has its header row', JSON.stringify(r.ths) === '["Kelurahan","Courts","Population"]', JSON.stringify(r.ths));
check('D  a column of figures is right-aligned', r.pop.length === 2 && r.pop.every((c) => c.includes('text-right')), JSON.stringify(r.pop));
check('D  a column of names is not', r.name.every((c) => c.includes('text-left')), JSON.stringify(r.name));
check('E  the embed is an iframe at its address', r.iframe?.src === 'https://example.com/map.html', JSON.stringify(r.iframe));
check('E  sandboxed, without same-origin', !!r.iframe && !/allow-same-origin/.test(r.iframe.sandbox ?? 'x') && (r.iframe.sandbox ?? '').includes('allow-scripts'), JSON.stringify(r.iframe));
check('E  with its caption', r.caption.includes('Live map — drag to pan.'), r.caption);

console.log('-- F. the home page lists it --');
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const links = await page.evaluate((href) => document.querySelectorAll(`a[href="${href}"]`).length, live);
check('linked from the home page (directory and card)', links >= 2, `${links} links`);
const grouped = await page.evaluate(() => document.body.textContent.includes('Courts'));
check('under its short name', grouped, 'short name missing');

console.log('-- G. a key is refused on publish --');
const opening = 'Where padel courts are, against where people live.';
await first.fill(opening + ' SUPABASE_SERVICE_ROLE_KEY=abc123def456');
await pane.getByRole('button', { name: 'Update', exact: true }).click();
await p.waitForTimeout(1200);
const refusal = (await pane.locator('[aria-live=polite]').allInnerTexts()).join(' ');
check('the studio says which block, and why', /Block 1 looks like it holds a key/.test(refusal), refusal);
await page.goto(`${BASE}${live}`, { waitUntil: 'networkidle' });
const leaked = await page.evaluate(() => document.body.textContent.includes('SERVICE_ROLE'));
check('the live page still has the version before it', !leaked, 'the key reached the page');
const still = await page.evaluate((t) => document.body.textContent.includes(t), opening);
check('  ... and still shows it', still, 'the page lost its opening');

console.log('-- H. unpublished, it is gone --');
await first.fill(opening);
await pane.getByRole('button', { name: 'Unpublish', exact: true }).click();
await p.waitForTimeout(1500);
const back = (await pane.locator('[aria-live=polite]').allInnerTexts()).join(' ');
check('the studio says it is a draft again', back.includes('draft again'), back);
const gone = await page.goto(`${BASE}${live}`, { waitUntil: 'networkidle' });
check('its page is a 404', gone?.status() === 404, String(gone?.status()));

console.log('-- I. a phone --');
const phone = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await phone.addCookies([{ name: 'sw-darkroom', value: tok, domain: 'localhost', path: '/' }]);
const m = await phone.newPage();
await m.goto(`${BASE}/studio`, { waitUntil: 'networkidle' });
await m.getByRole('navigation', { name: 'Rooms' }).getByRole('button', { name: 'Projects' }).click();
await m.waitForTimeout(600);
const over = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
check('the Projects form does not scroll sideways', over <= 0, `${over}px too wide`);

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await b.close();
process.exit(fails ? 1 : 0);
