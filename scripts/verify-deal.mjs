// Run: node scripts/verify-deal.mjs <port-of-a-running-build>
//
// The deal on the first screen (HalloSection.tsx): after the intro, the word
// arrives and the plates travel out from it to where they are pinned.
//
// An entrance that hides pictures until code runs has four ways to leave
// them hidden, and each is checked. The worst is the last: the page's script
// never arrives, but the inline head script has already set the class that
// hides the plates. Only the CSS backstop gets them back.
//
// Check 1 is a guard: there have to be plates on screen to count.
import { chromium } from 'playwright';

const PORT = process.argv[2];
if (!PORT) { console.error('usage: verify-deal.mjs <port>'); process.exit(2); }
const URL = `http://localhost:${PORT}/`;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
let fail = 0;
const check = (ok, name, d) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? '  — ' + d : ''}`); if (!ok) fail++; };

// Visible plates, and how many of them are at rest: in place and opaque.
const plates = (p) => p.evaluate(() => {
  const els = [...document.querySelectorAll('.hallo-plate')].filter((e) => e.offsetParent);
  const rest = els.filter((e) => {
    const c = getComputedStyle(e);
    return c.transform === 'none' && parseFloat(c.opacity) > 0.99;
  });
  return { n: els.length, rest: rest.length, dealt: document.querySelector('.hallo-stage')?.dataset.dealt };
});

{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  // Sample until the deal is under way; then a plate must be off its pin.
  let moving = null;
  for (let t = 0; t < 60 && !moving; t++) {
    const s = await plates(p);
    if (s.dealt === 'running' && s.rest < s.n) moving = s;
    else await p.waitForTimeout(50);
  }
  check(!!moving, '2  the plates actually travel', moving ? `${moving.n - moving.rest} of ${moving.n} in flight` : 'never saw one move');
  await p.waitForTimeout(2500);
  const end = await plates(p);
  check(end.n >= 4, '1  guard: plates on the board', `${end.n}`);
  check(end.dealt === 'done' && end.rest === end.n, '3  and every one lands, in place and opaque', `${end.rest}/${end.n}, ${end.dealt}`);
  await ctx.close();
}
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'networkidle' });
  const s = await plates(p);
  check(s.dealt === 'skipped' && s.rest === s.n, '4  reduced motion: no deal, the board is simply there', `${s.rest}/${s.n}, ${s.dealt}`);
  await ctx.close();
}
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  const s = await plates(p);
  check(s.rest === s.n, '5  no script at all: nothing is ever hidden', `${s.rest}/${s.n}`);
  await ctx.close();
}
{
  // Inline head scripts run; the page's bundle never arrives.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.route(/\/_next\/static\/.*\.js/, (r) => r.abort());
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  const early = await plates(p);
  await p.waitForTimeout(6600);
  const late = await plates(p);
  check(early.rest < early.n && late.rest === late.n,
    '6  bundle never arrives: hidden at first, back by the backstop', `${early.rest}/${early.n} -> ${late.rest}/${late.n}`);
  await ctx.close();
}
await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
