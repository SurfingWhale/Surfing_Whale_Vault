// Run: node scripts/verify-headlines.mjs <port-of-a-running-build>
//
// The section headlines on / (SectionLabel.tsx): the sentence under each
// label, set large, each word sliding up out of its own mask once when the
// section is reached.
//
// A reveal that hides text has three ways to hide it for good, and each is
// checked, because a headline nobody can read is worse than no motion at all:
//   with no script, with reduced motion, and on a part of the page the
//   reader has not reached yet but that the observer never fires for.
//
// Check 1 is the guard: the headlines must exist, or every "is visible"
// below passes on nothing.
import { chromium } from 'playwright';

const PORT = process.argv[2];
if (!PORT) { console.error('usage: verify-headlines.mjs <port>'); process.exit(2); }
const URL = `http://localhost:${PORT}/`;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
let fail = 0;
const check = (ok, name, d) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? '  — ' + d : ''}`); if (!ok) fail++; };

// translateY of the first word of headline n, in px (0 = at rest).
const offset = (p, n) => p.evaluate((n) => {
  const heads = document.querySelectorAll('.section-head');
  const w = heads[n]?.querySelector('.mask-word > span');
  if (!w) return null;
  const m = getComputedStyle(w).transform;
  return m === 'none' ? 0 : Math.round(new DOMMatrix(m).m42);
}, n);

{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => sessionStorage.setItem('sw-intro-seen', '1'));
  await p.goto(URL, { waitUntil: 'networkidle' });
  const n = await p.locator('.section-head').count();
  check(n >= 5, '1  guard: the headlines exist', `${n}`);
  if (n < 5) process.exit(1);

  const last = n - 1;
  const before = await offset(p, last);
  check(before > 0, '2  a headline below the fold waits, masked', `${before}px down`);

  await p.locator('.section-head').nth(last).scrollIntoViewIfNeeded();
  await p.waitForTimeout(1600);
  check((await offset(p, last)) === 0, '3  reaching it brings every word up to rest');

  // Words are separate spans; the sentence must still read as one sentence.
  // The index headline: the shelves under it now carry the track names and a
  // count, set from the studio, so this is the first headline whose words
  // are fixed in the code.
  const text = (await p.locator('.section-head-line').nth(0).innerText()).replace(/\s+/g, ' ').trim();
  check(/^Everything with a page of its own\.$/.test(text),
    '4  the split words still read as one sentence', text);
  await ctx.close();
}
for (const [label, opts] of [['no script', { javaScriptEnabled: false }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  const n = await p.locator('.section-head').count();
  const hidden = [];
  for (let i = 0; i < n; i++) if ((await offset(p, i)) !== 0) hidden.push(i);
  check(hidden.length === 0, `5  ${label}: every headline is simply there`, hidden.length ? `masked: ${hidden}` : `${n} at rest`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
