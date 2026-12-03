// app/components/FolderRail.tsx
//
// The case-study folders, dealt as a deck on a phone and laid as a grid on
// anything wider.
//
// WHY. Stacked one under another on a 390px screen, seven folders were 2,740px
// of page — the longest stretch on the site, and every folder the same shape
// at the same size, so it read as a list you scroll through rather than a
// set of things to pick up. Sideways, one folder stands in front with the
// next one showing at the edge, which is the cue that there is more without
// any words. The front folder is the open one: swiping is the gesture a thumb
// already makes, and the folder answers it — the same rule as the work stage,
// "where you are is what is live", turned on its side.
//
// Native scroll-snap does the physics, so it is a real scroll: flick, fling,
// rubber-band, keyboard and screen reader all behave the way the platform
// does. The script only reads which card is in front.
"use client";

import { Children, cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement } from "react";

export function FolderRail({
  children,
  label,
  className = "",
}: {
  children: React.ReactNode;
  /** Names the deck for a screen reader: "Selected case studies". */
  label: string;
  className?: string;
}) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{ forceOpen?: boolean }>[];
  const rail = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(0);
  // Null until measured: on the server and a wide screen the rail is a grid
  // and leaves the folders to their own hover.
  const [deck, setDeck] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setDeck(mq.matches);
    sync();
    mq.addEventListener("change", sync);

    let frame = 0;
    const pick = () => {
      frame = 0;
      const mid = el.getBoundingClientRect().left + el.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      Array.from(el.children).forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      setFront((f) => (f === best ? f : best));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(pick); };
    el.addEventListener("scroll", schedule, { passive: true });

    // The deck opens its front folder only while the deck is on screen, so
    // the motion happens where the reader is looking rather than off-screen.
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), {
      rootMargin: "-30% 0px -30% 0px",
    });
    io.observe(el);

    return () => {
      mq.removeEventListener("change", sync);
      el.removeEventListener("scroll", schedule);
      io.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const go = (i: number) => {
    const el = rail.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.clientWidth) / 2, behavior: "smooth" });
  };

  const n = items.length;
  return (
    <div className={className}>
      <div
        ref={rail}
        role="region"
        aria-label={label}
        data-folder-rail
        className="folder-rail flex gap-5 overflow-x-auto snap-x snap-mandatory -mx-6 px-[11vw] pt-10 pb-2
                   [scrollbar-width:none] [&::-webkit-scrollbar]:hidden
                   sm:mx-0 sm:px-0 sm:pt-0 sm:pb-0 sm:grid sm:grid-cols-2 sm:gap-8 sm:overflow-visible sm:snap-none"
      >
        {items.map((child, i) => (
          <div
            key={child.key ?? i}
            data-folder-card
            data-front={deck && i === front ? "" : undefined}
            className="folder-rail-card shrink-0 w-[78vw] snap-center sm:w-auto"
          >
            {cloneElement(child, deck ? { forceOpen: seen && i === front } : {})}
          </div>
        ))}
      </div>

      {/* The deck's own furniture, phone only: where you are, and a way to
          get to the others without a swipe. */}
      {n > 1 && (
        <div className="sm:hidden mt-5 flex items-center gap-4" aria-hidden={!deck}>
          <span className="font-mono text-[11px] tabular-nums text-fg-muted shrink-0">
            {String(front + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <span className="relative flex-1 h-px bg-border overflow-hidden">
            <span
              className="absolute inset-y-0 left-0 bg-fg transition-[width] duration-300 ease-[var(--ease-out)]"
              style={{ width: `${((front + 1) / n) * 100}%` }}
            />
          </span>
          <span className="flex gap-1 shrink-0">
            <button
              type="button"
              onClick={() => go(Math.max(0, front - 1))}
              disabled={front === 0}
              aria-label="Previous case study"
              className="grid place-items-center w-11 h-11 rounded-full border border-border text-fg disabled:opacity-30 active:scale-95 transition-[transform,opacity] duration-150"
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              type="button"
              onClick={() => go(Math.min(n - 1, front + 1))}
              disabled={front === n - 1}
              aria-label="Next case study"
              className="grid place-items-center w-11 h-11 rounded-full border border-border text-fg disabled:opacity-30 active:scale-95 transition-[transform,opacity] duration-150"
            >
              <span aria-hidden="true">→</span>
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
