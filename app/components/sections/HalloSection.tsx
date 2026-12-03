// app/components/sections/HalloSection.tsx
//
// The greeting, with the work scattered round it.
//
// It used to be the word alone on an empty screen — which, now that the hero
// opens with evidence (PRD 24), meant a stranger met a full screen of nothing
// before meeting any of it. The word stays; what is round it is the point.
//
// The structure is borrowed and the look is not. The reference pinned small
// captioned photographs at irregular positions around a centred serif line,
// each one labelled in a handwriting-sized note — "new manicure", "my gym" —
// so the screen reads as a pinboard rather than a hero. That arrangement is
// what is taken. Its deep red ground and its typeface are not: this site is
// ink on paper, and dropping someone else's colour into it would make the
// first screen the one place on the site that belongs to a different site.
//
// The pictures cycle. That behaviour came off the wordmark the hero used to
// carry — a slot that work keeps passing through, changing about once a
// second and never stopping while the page is open. Choosing the plate for the
// hero cost that, and this is where it goes: six slots instead of one, each on
// its own offset so they never flip together, which is the difference between
// a pinboard breathing and a slideshow.
"use client";

import { useEffect, useRef, useState } from "react";
import { ChromeWord } from "@/app/components/ChromeWord";

// One plate changes per tick, and there are six plates — so any given plate
// holds for 6 x 700ms, about four seconds, and something on the board is
// always just about to move. The wordmark this came from held one slot for a
// second; six slots on that clock would be a strobe.
const TICK_MS = 700;

interface Frame {
  src: string;
  alt: string;
  /** The note pinned beside it. Short, lowercase, true. */
  note: string;
}

// Every caption is the photograph's own description cut short — the alts in
// app/data/photography.ts. Nothing here is invented copy about a picture
// nobody checked.
const PLATES: Frame[][] = [
  [
    { src: "/photos/cilincing-worker.jpg", alt: "A dock worker in an orange jacket crossing a plank between concrete forms", note: "a plank in Cilincing" },
    { src: "/work/flash/a2.jpg", alt: "The same dock, a moment earlier", note: "same dock, earlier" },
  ],
  [
    { src: "/photos/jakarta-platform.jpg", alt: "Commuters waiting on a Jakarta station platform, tracks curving away toward the skyline", note: "waiting for the train" },
    { src: "/work/flash/a3.jpg", alt: "The platform from the footbridge", note: "from the footbridge" },
  ],
  [
    { src: "/photos/tower-above-clouds.jpg", alt: "A telecoms tower standing above a bank of cloud, shot on black and white film", note: "above the cloud" },
    { src: "/work/flash/a4.jpg", alt: "The same tower, black and white", note: "black and white" },
  ],
  [
    { src: "/photos/cirimpak-valley.jpg", alt: "A valley town seen through foliage from a hillside, a transmission tower rising from the treeline", note: "a valley, through trees" },
    { src: "/work/flash/a6.jpg", alt: "The valley from higher up", note: "higher up" },
  ],
  [
    { src: "/photos/lantern-market.jpg", alt: "A man on a stairway looking toward a market stall hung with red lanterns, a light leak across the frame", note: "red lanterns" },
    { src: "/work/flash/a5.jpg", alt: "The stairway by the stall", note: "the stairway" },
  ],
  [
    { src: "/work/flash/a7.jpg", alt: "Fauzy, sitting", note: "the one of me" },
  ],
];

// ---- The deal ----------------------------------------------------------------
// The board used to be there, finished, the moment the intro's wave cleared —
// so the first screen arrived as a still and the site read as static from its
// first frame. Now it is dealt: the word arrives, then the plates leave it one
// at a time and travel out to where they are pinned, each on a curve rather
// than a straight line, in order round the word like cards round a table.
//
// It is an entrance, and the brand book is wary of those ("an entrance that
// delays reading"). So it is held to what keeps one honest: there is nothing
// on this screen to read except the word, which arrives first; the page
// scrolls the whole time; it runs once per load and never again; under
// reduced motion it does not run at all; and if the script never arrives, a
// CSS backstop in globals.css puts every plate where it belongs after six
// seconds regardless.
const WORD_MS = 700;
const DEAL_FROM = 260;   // the first plate leaves while the word is landing
const CARD_MS = 640;
const STAGGER = 115;     // six plates are all on the board inside ~1.5s
/** How far round the word each plate swings on its way out. Negative is
 *  clockwise on screen, which is the direction they are dealt in. */
const SWEEP = -38 * (Math.PI / 180);

function deal(stage: HTMLElement, word: HTMLElement | null) {
  stage.dataset.dealt = "running";
  const ease = "cubic-bezier(0.2, 0.7, 0.2, 1)";

  word?.animate(
    [
      { opacity: 0, transform: "scale(0.84)", filter: "blur(14px)" },
      { opacity: 1, transform: "none", filter: "blur(0)" },
    ],
    { duration: WORD_MS, easing: ease, fill: "backwards" }
  );

  // The pivot is the word: every plate starts there and goes out from it.
  const anchor = (word ?? stage).getBoundingClientRect();
  const px = anchor.left + anchor.width / 2;
  const py = anchor.top + anchor.height / 2;

  const plates = Array.from(stage.querySelectorAll<HTMLElement>(".hallo-plate"))
    .filter((el) => el.offsetParent !== null) // two are display:none on a phone
    .map((el) => {
      const r = el.getBoundingClientRect();
      const fx = r.left + r.width / 2 - px;   // pivot -> resting place
      const fy = r.top + r.height / 2 - py;
      return { el, fx, fy, angle: Math.atan2(fy, fx) };
    })
    // Dealt round the word, starting from twelve o'clock and going clockwise,
    // so the order reads as a circle rather than as the DOM's order.
    .sort((a, b) => norm(a.angle) - norm(b.angle));

  let last: Animation | undefined;
  plates.forEach(({ el, fx, fy }, k) => {
    // Halfway out, the plate is 55% of the way there and swung SWEEP round
    // the word — that offset off the straight line is what makes the path a
    // curve. Expressed as translates relative to its resting place.
    const c = Math.cos(SWEEP), sn = Math.sin(SWEEP);
    const mx = 0.55 * (fx * c - fy * sn) - fx;
    const my = 0.55 * (fx * sn + fy * c) - fy;
    const tilt = fx < 0 ? 1 : -1;
    last = el.animate(
      [
        { opacity: 0, transform: `translate(${-fx}px, ${-fy}px) rotate(${22 * tilt}deg) scale(0.5)` },
        { opacity: 1, offset: 0.5, transform: `translate(${mx}px, ${my}px) rotate(${-7 * tilt}deg) scale(1.04)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: CARD_MS, delay: DEAL_FROM + k * STAGGER, easing: ease, fill: "backwards" }
    );
  });

  const done = () => { stage.dataset.dealt = "done"; };
  if (last) last.finished.then(done, done); else done();
}

/** An angle measured from twelve o'clock, clockwise, in [0, 2π). */
function norm(a: number) {
  const t = a + Math.PI / 2;
  return ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
}

/** Where the note sits. The reference alternates; so does this. */
const NOTE_ABOVE = [true, false, true, false, true, false];

function Plate({ frames, i, tick, of }: { frames: Frame[]; i: number; tick: number; of: number }) {
  // The index advances once every `of` ticks, and the + i means each plate
  // crosses that boundary on a different tick — so exactly one changes at a
  // time, in a loop round the board.
  //
  // The first version of this wrote `(tick + i * 2) % frames.length`, which
  // for a two-frame list is `tick % 2` for EVERY plate: all six flipped in
  // unison, which is what the comment above it claimed it prevented. The
  // checker caught it only by accident — with every plate on one parity, a
  // 3.4-second sample window straddled the boundary and the test was a coin
  // toss. Staggering properly made the behaviour testable as well as better.
  const f = frames[Math.floor((tick + i) / of) % frames.length];
  const above = NOTE_ABOVE[i];
  return (
    <figure className={`hallo-plate hallo-plate-${i + 1}`}>
      {/* The number always sits on the frame, whichever side the note takes.
          Set in the mono at full ink against the note's muted grey, which is
          where the weight comes from — the site already numbers things this
          way (the index rows, the note cards, the plate in the hero), and a
          bold sans figure here would have been a fourth numeric voice on a
          page that has one. */}
      <figcaption className="hallo-head">
        <span className="hallo-num">({i + 1})</span>
        {above && <span className="hallo-note">{f.note}</span>}
      </figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={f.src} alt={f.alt} loading={i < 3 ? "eager" : "lazy"} />
      {!above && <figcaption className="hallo-note">{f.note}</figcaption>}
    </figure>
  );
}

export function HalloSection() {
  const [tick, setTick] = useState(0);
  const stage = useRef<HTMLElement>(null);
  const word = useRef<HTMLDivElement>(null);

  // The deal waits for the intro. While <html> carries `intro` the overlay is
  // still covering the page; when `intro-out` arrives its wave starts to
  // uncover it, and the deal begins once the page is clear, so the first
  // plate leaves the word in full view. On a load with no intro — seen already this session —
  // it begins at once.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const release = () => { el.dataset.dealt = "skipped"; };
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return release();
    if (typeof el.animate !== "function") return release();
    // Landing further down the page — a reload mid-scroll, a #link — means
    // nobody is looking at the board. Put it out finished, not dealt.
    if (el.getBoundingClientRect().bottom < 0) return release();

    const html = document.documentElement;
    let timer = 0;
    let fired = false;
    const go = () => { if (!fired) { fired = true; deal(el, word.current); } };
    const check = () => {
      if (!html.classList.contains("intro")) return go();
      // 620ms: the intro's wave takes 550 to uncover the page and its veil
      // another 250 to fade. Started at 260, the first plates were dealt
      // under the grey veil — the best part of the motion, half-hidden.
      if (html.classList.contains("intro-out") && !timer) timer = window.setTimeout(go, 620);
    };
    const mo = new MutationObserver(check);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    check();
    return () => { mo.disconnect(); window.clearTimeout(timer); };
  }, []);

  // Runs only while the greeting is on screen and only if motion is wanted —
  // the same two conditions the chrome effect is held to, for the same reason:
  // nothing on this page should keep working after it has scrolled away.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let onScreen = false;
    const apply = () => {
      const want = onScreen && !motion?.matches;
      if (want && !timer) timer = window.setInterval(() => setTick((t) => t + 1), TICK_MS);
      if (!want && timer) { window.clearInterval(timer); timer = 0; }
    };
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; apply(); });
    io.observe(el);
    motion?.addEventListener?.("change", apply);
    return () => {
      io.disconnect();
      motion?.removeEventListener?.("change", apply);
      if (timer) window.clearInterval(timer);
    };
  }, []);

  return (
    <section ref={stage} data-spot aria-label="Hallo" className="hallo-stage">
      <div className="hallo-scatter" aria-hidden="true">
        {PLATES.map((frames, i) => (
          <Plate key={i} frames={frames} i={i} tick={tick} of={PLATES.length} />
        ))}
      </div>

      <div className="frame relative h-full flex flex-col">
        <div ref={word} className="hallo-word m-auto w-full">
          <ChromeWord text="Hallo!" tone="hot" fit height="min(38svh, 40vw)" />
        </div>
        <p className="pb-8 text-[11px] font-medium uppercase tracking-[0.14em] leading-[1.5] text-fg-label">
          Scroll ↓
        </p>
      </div>
    </section>
  );
}
