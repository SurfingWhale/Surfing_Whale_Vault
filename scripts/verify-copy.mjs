// Run: node scripts/verify-copy.mjs [port]   (default 3477)
//
// The home page's words are his to change, from /studio → Copy, without a
// commit. Against a fresh build pointed at a FRESH scripts/fake-supabase.mjs
// (see verify-projects.mjs for the harness).
//
//   A  untouched, the page reads exactly as the code wrote it (defaults)
//   B  the studio has a Copy room with the page's fields, filled in
//   C  a tagline, a section headline and the About paragraph changed there
//      are what the home page says after saving
//   D  a paragraph break in Photography makes two paragraphs
//   E  "Back to the original" and Save put the original back on the page
//   F  a key pasted into a field is refused, and nothing is saved
//
// Proved against the bug: with page.tsx no longer passing the copy to the
// sections, C fails; with saveCopy() never deleting, E fails.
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

const ORIG_TAGLINE = 'I like building things that tell a story rather than report a number.';
const ORIG_ABOUT = 'Accounting first, then data. That order matters: I learned to care whether a number reconciles before I learned to plot one. Most of what is here started because something looked off and I wanted to know why.';

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addCookies([{ name: 'sw-darkroom', value: tok, domain: 'localhost', path: '/' }]);
await ctx.addInitScript(() => { try { localStorage.setItem('sw-visitor-card', String(Date.now())); } catch {} });

const home = await ctx.newPage();
const read = async () => {
  await home.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await home.waitForTimeout(2500); // the tagline resolves letter by letter
  return home.evaluate(() => ({
    tagline: document.querySelector('.hero-card-line')?.getAttribute('aria-label') || document.querySelector('.hero-card-line')?.textContent?.trim(),
    index: document.querySelector('#directory .section-head-line')?.textContent?.replace(/\s+/g, ' ').trim(),
    about: document.querySelector('#CV .ink')?.textContent?.trim(),
    photo: [...document.querySelectorAll('#photography .ink')].map((p) => p.textContent.trim()),
  }));
};

console.log('-- A. untouched --');
const a = await read();
check('A  the tagline is the original', a.tagline === ORIG_TAGLINE, a.tagline);
check('A  the About paragraph is the original', a.about === ORIG_ABOUT, a.about);

console.log('-- B, C, D. the Copy room --');
const p = await ctx.newPage();
await p.goto(`${BASE}/studio`, { waitUntil: 'networkidle' });
const room = p.getByRole('navigation', { name: 'Rooms' }).getByRole('button', { name: 'Copy' });
check('B  there is a Copy room', (await room.count()) === 1, 'no Copy button');
if (!(await room.count())) { await b.close(); process.exit(1); }
await room.click();
await p.waitForTimeout(800);
const pane = p.locator('div.mt-8 > div:not([hidden])');
const tag = pane.getByRole('textbox').nth(1); // Data: Kicker, Tagline, …
check('B  the fields come filled with the page as it is', (await tag.inputValue()) === ORIG_TAGLINE, await tag.inputValue());

await tag.fill('Saya suka bikin sesuatu yang bercerita.');
const textboxes = pane.getByRole('textbox');
const all = await textboxes.evaluateAll((els) => els.map((el) => el.value));
const iIndex = all.indexOf('Everything with a page of its own.');
const iAbout = all.indexOf(ORIG_ABOUT);
const iPhoto = all.findIndex((v) => v.startsWith('I might snap myself'));
await textboxes.nth(iIndex).fill('Semua yang punya halaman sendiri.');
await textboxes.nth(iAbout).fill('Akuntansi dulu, baru data.');
await textboxes.nth(iPhoto).fill('Paragraf pertama.\n\nParagraf kedua.');
await pane.getByRole('button', { name: 'Save' }).click();
await p.waitForTimeout(1200);
const said = (await pane.locator('[aria-live=polite]').innerText()).trim();
check('C  saving says so', said.startsWith('Saved'), said);

const c = await read();
check('C  the tagline is his', c.tagline === 'Saya suka bikin sesuatu yang bercerita.', c.tagline);
check('C  the index headline is his', c.index === 'Semua yang punya halaman sendiri.', c.index);
check('C  the About paragraph is his', c.about === 'Akuntansi dulu, baru data.', c.about);
// The photography text is on the Photographs side of the mode switch.
await home.getByRole('button', { name: /^Photographs$/ }).first().click();
await home.waitForTimeout(1200);
const photo = await home.evaluate(() => [...document.querySelectorAll('#photography .ink')].map((p) => p.textContent.trim()));
check('D  a blank line makes two paragraphs', JSON.stringify(photo) === '["Paragraf pertama.","Paragraf kedua."]', JSON.stringify(photo));

console.log('-- E. back to the original --');
await tag.scrollIntoViewIfNeeded();
const back = pane.getByRole('button', { name: 'Back to the original' });
const n = await back.count();
check('E  each changed field offers the way back', n >= 4, `${n} buttons`);
while (await back.count()) await back.first().click();
await pane.getByRole('button', { name: 'Save' }).click();
await p.waitForTimeout(1200);
const e2 = await read();
check('E  the original tagline is back on the page', e2.tagline === ORIG_TAGLINE, e2.tagline);
check('E  the original About is back', e2.about === ORIG_ABOUT, e2.about);

console.log('-- F. a key is refused --');
await tag.fill('SUPABASE_SERVICE_ROLE_KEY=abc123def456');
await pane.getByRole('button', { name: 'Save' }).click();
await p.waitForTimeout(1000);
const refused = (await pane.locator('[aria-live=polite]').innerText()).trim();
check('F  the studio refuses it and names the field', /Tagline.*looks like it holds a key/.test(refused), refused);
const f = await read();
check('F  the page is unchanged', f.tagline === ORIG_TAGLINE, f.tagline);

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await b.close();
process.exit(fails ? 1 : 0);
