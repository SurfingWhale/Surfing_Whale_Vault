// app/components/ProjectGallery.tsx
//
// Two or more pictures in a row in a case study, laid out the way the ark
// reference lays out its gallery: edge to edge, a sideways row of large
// frames, each with its caption set as a label under it, and a pair of round
// buttons to step through. Native scroll-snap does the moving, so a swipe,
// a trackpad and the keyboard all behave the way the platform does; the
// buttons are for a mouse, which has no sideways gesture.
"use client";

import { useEffect, useRef, useState } from "react";
import type { Block } from "@/app/lib/writing";

export function ProjectGallery({ images }: { images: Block[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    let frame = 0;
    const pick = () => {
      frame = 0;
      const left = el.getBoundingClientRect().left;
      let best = 0;
      let bestDist = Infinity;
      Array.from(el.children).forEach((c, i) => {
        const d = Math.abs(c.getBoundingClientRect().left - left - parseFloat(getComputedStyle(el).paddingLeft));
        if (d < bestDist) { bestDist = d; best = i; }
      });
      setAt(best);
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(pick); };
    el.addEventListener("scroll", on, { passive: true });
    return () => { el.removeEventListener("scroll", on); if (frame) cancelAnimationFrame(frame); };
  }, []);

  const go = (i: number) => {
    const el = rail.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft), behavior: "smooth" });
  };

  return (
    <section className="my-16" aria-label="Gallery" data-gallery>
      <div className="frame flex items-end justify-between gap-6 mb-6">
        <h2 className="text-[34px] sm:text-[56px] min-[66rem]:text-[80px] font-medium tracking-[-0.045em] leading-[0.95] text-fg">
          Gallery
        </h2>
        <div className="flex gap-2 shrink-0">
          <button type="button" onClick={() => go(Math.max(0, at - 1))} disabled={at === 0} aria-label="Previous picture"
            className="grid place-items-center w-11 h-11 sm:w-14 sm:h-14 rounded-full border border-border-strong text-fg disabled:opacity-30 active:scale-95 transition-[transform,opacity] duration-150">
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" onClick={() => go(Math.min(images.length - 1, at + 1))} disabled={at === images.length - 1} aria-label="Next picture"
            className="grid place-items-center w-11 h-11 sm:w-14 sm:h-14 rounded-full border border-border-strong text-fg disabled:opacity-30 active:scale-95 transition-[transform,opacity] duration-150">
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <div
        ref={rail}
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory px-6 scroll-px-6 pb-2
                   [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((img, i) => (
          <figure key={i} className="m-0 shrink-0 snap-start">
            {/* Each picture keeps its own shape at one height, so a phone
                screen and a wide dashboard sit in the same row uncropped. */}
            <div
              className="h-[300px] sm:h-[420px] min-[66rem]:h-[520px] max-w-[86vw] overflow-hidden rounded-[3px] bg-bg-muted"
              style={{ aspectRatio: `${img.width || 4} / ${img.height || 3}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.text} width={img.width} height={img.height} loading="lazy"
                className="w-full h-full object-cover" />
            </div>
            {/* The caption only: the alt text describes the picture to someone
                who cannot see it, and read out as a label it is a paragraph.
                A short caption is set as a label, a long one as a line. */}
            {img.caption && (
              <figcaption className="mt-3 flex items-baseline gap-2" style={{ maxWidth: "min(86vw, 520px)" }}>
                <span className="font-mono text-[11px] tabular-nums text-fg-muted shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={img.caption.length <= 32
                  ? "text-[15px] sm:text-[18px] font-medium uppercase tracking-[-0.01em] text-fg"
                  : "text-[13px] leading-[1.6] text-fg-body line-clamp-2"}>
                  {img.caption}
                </span>
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    </section>
  );
}
