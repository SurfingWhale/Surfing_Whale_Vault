// Run: node scripts/verify-mobile-motion.mjs [port]   (default 3477)
//
// "Pas gw scroll ke bawah, interactive di mobile-nya hilang… mapnya gede
// banget di mobile." Past the first screen a phone had nothing that answered
// the thumb: the case folders only open on hover, so every one stayed shut —
// a column of blank white cards with a title at the foot — and the map plate
// was a 390px square that pushed the name off the first screen.
//
//   A  on a phone, a folder scrolled into the middle of the screen opens
//   B  ... and shuts again once it is scrolled away
//   C  on a desktop, scrolling alone opens nothing (hover still decides)
//   D  the map plate is a plate, not a screen: at most 300px tall on a phone
//   E  the plate moves with the scroll (where scroll timelines exist)
//   F  with reduced motion, the plate is still
//   G  the work stage's live row follows the scroll and steps forward
//
// Proved against the bug: with CaseFolder no longer observing the folder
// (io.observe removed), A fails; with the plate's height back at 46svh, D fails; with
// the scroll-driven animation removed, E fails.
import { chromium } from 'playwright';

const PORT = process.argv[2] || '3477';
const URL_ = `http://localhost:${PORT}/`;
let fails = 0;
const check = (name, ok, got) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  -> ' + got}`);
  if (!ok) fails++;
};

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });

async function open(ctxOpts) {
  const ctx = await b.newContext(ctxOpts);
  const p = await ctx.newPage();
  await p.goto(URL_, { waitUntil: 'networkidle' });
  await p.waitForTimeout(3500); // the intro
  return { ctx, p };
}

const centre = (p, sel, i = 0) => p.evaluate(([sel, i]) => {
  const el = document.querySelectorAll(sel)[i];
  const r = el.getBoundingClientRect();
  scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2);
}, [sel, i]);

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

{
  const { ctx, p } = await open(phone);
  const n = await p.locator('a.group:has(svg path.fill-folder), button.group:has(svg path.fill-folder)').count();
  check('guard: the page has case folders', n >= 2, `${n} folders`);

  console.log('-- A, B. folders on a phone --');
  await centre(p, 'svg path.fill-folder', 0);
  await p.waitForTimeout(800);
  const openNow = await p.evaluate(() => {
    const f = document.querySelector('svg path.fill-folder').closest('a,button');
    return f.hasAttribute('data-folder-open');
  });
  check('A  a folder in the middle of the screen is open', openNow, 'still shut');
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(800);
  const shut = await p.evaluate(() =>
    !document.querySelector('svg path.fill-folder').closest('a,button').hasAttribute('data-folder-open'));
  check('B  scrolled away, it shuts', shut, 'still open');

  console.log('-- D, E. the map plate --');
  const plate = await p.evaluate(() => {
    // The frame, which clips: the picture inside it is scaled while it moves.
    const f = document.querySelector('.hero-plate-frame');
    return f ? Math.round(f.getBoundingClientRect().height) : -1;
  });
  check('D  the plate is at most 300px tall', plate > 0 && plate <= 300, `${plate}px`);
  const scaleAt = async (y) => {
    await p.evaluate((y) => scrollTo(0, y), y);
    await p.waitForTimeout(400);
    return p.evaluate(() => getComputedStyle(document.querySelector('.hero-plate-frame > img')).transform);
  };
  const top = await p.evaluate(() => document.querySelector('.hero-plate-frame').getBoundingClientRect().top + scrollY);
  const t1 = await scaleAt(Math.max(0, top - 700));
  const t2 = await scaleAt(top + 100);
  check('E  the plate moves with the scroll', t1 !== t2 && t1 !== 'none', `${t1} vs ${t2}`);

  console.log('-- G. the work stage --');
  const rows = await p.locator('[data-stage-row]').count();
  await centre(p, '[data-stage-row]', Math.min(3, rows - 1));
  await p.waitForTimeout(700);
  const live = await p.evaluate(() => {
    const rs = [...document.querySelectorAll('[data-stage-row]')];
    const mid = innerHeight / 2;
    const near = rs.map((r) => Math.abs(r.getBoundingClientRect().top + r.getBoundingClientRect().height / 2 - mid));
    const want = near.indexOf(Math.min(...near));
    const shift = (i) => getComputedStyle(rs[i].firstElementChild).transform;
    return { want, wantShift: shift(want), otherShift: shift(want === 0 ? 1 : 0) };
  });
  check('G  the row in the middle steps forward, the others do not',
    live.wantShift !== 'none' && live.wantShift !== live.otherShift, JSON.stringify(live));
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check('   nothing scrolls sideways', over <= 0, `${over}px`);
  await ctx.close();
}

{
  console.log('-- C. a desktop --');
  const { ctx, p } = await open({ viewport: { width: 1280, height: 900 } });
  await centre(p, 'svg path.fill-folder', 0);
  await p.mouse.move(5, 5);
  await p.waitForTimeout(800);
  const opened = await p.evaluate(() =>
    document.querySelector('svg path.fill-folder').closest('a,button').hasAttribute('data-folder-open'));
  check('C  scrolling alone opens nothing', !opened, 'opened by scroll');
  await ctx.close();
}

{
  console.log('-- F. reduced motion --');
  const { ctx, p } = await open({ ...phone, reducedMotion: 'reduce' });
  const top = await p.evaluate(() => document.querySelector('.hero-plate-frame').getBoundingClientRect().top + scrollY);
  const at = async (y) => {
    await p.evaluate((y) => scrollTo(0, y), y);
    await p.waitForTimeout(300);
    return p.evaluate(() => getComputedStyle(document.querySelector('.hero-plate-frame > img')).transform);
  };
  const a = await at(Math.max(0, top - 700));
  const c = await at(top + 100);
  check('F  the plate is still', a === c, `${a} vs ${c}`);
  await ctx.close();
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await b.close();
process.exit(fails ? 1 : 0);
