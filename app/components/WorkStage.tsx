// app/components/WorkStage.tsx
//
// The index set the way the reference sets it: white type standing on the
// work itself, at display size, with the row you are on underlined in an
// accent and everything else stepping back.
//
// One thing had to be solved rather than copied. The reference stands its
// type on photographs — a room, a person, mid-tone and busy in the right
// places. These rows carry pale maps on near-white paper, and white type over
// an isochrone is invisible. So the media sits under a scrim heavy enough to
// carry text and light enough to still read as the picture it is, and the
// picture is blurred past reading, because a legend and street labels behind a
// headline is noise either way. The stage runs edge to edge, so object-cover
// scales the screenshot with the viewport and its figures grow with it; the
// blur grows too (2vw on a wide screen) so they never come back legible.
//
// Everything else is the reference: the path heading, the counter, the year
// as a superior, the accent rule under the live row, the arrow chip.
"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { WorkRow } from "./WorkIndex";

export function WorkStage({ rows, label }: { rows: WorkRow[]; label: string }) {
  const [active, setActive] = useState(0);
  // Touch mode. False on the server and on the first client paint, so the two
  // agree; the effect below turns it on only where there is no pointer.
  const [touch, setTouch] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const shown = rows[active] ?? rows[0];

  // WHAT HOVER DOES ON A PHONE: nothing. `active` moves on mouseenter and on
  // focus, and a tap on a <Link> navigates rather than focusing it, so on a
  // touch screen this component sat on row 0 for ever — the counter read
  // 01 / 04 beside a list of seven, the backdrop never changed, and the line
  // at the foot described the first row while the reader looked at the fifth.
  //
  // The honest analogue of "the row the pointer is on" is "the row you have
  // scrolled to". The observer is only a cheap trigger; on each callback every
  // row is measured and the one nearest the middle of the screen wins, which
  // behaves correctly when two rows straddle the line and when the stage is
  // scrolled past entirely.
  useEffect(() => {
    if (!window.matchMedia("(hover: none)").matches) return;
    setTouch(true);

    const items = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-stage-row]") ?? []
    );
    if (!items.length) return;

    let frame = 0;
    const pick = () => {
      frame = 0;
      const mid = window.innerHeight / 2;
      let best = 0;
      let bestDist = Infinity;
      items.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      setActive((a) => (a === best ? a : best));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(pick); };

    const io = new IntersectionObserver(schedule, {
      // A band across the middle of the screen. Entering or leaving it is what
      // wakes the measurement; the measurement itself ignores the band.
      rootMargin: "-45% 0px -45% 0px",
    });
    items.forEach((el) => io.observe(el));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    pick();

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const groups = useMemo(() => {
    const out: { name: string; items: { row: WorkRow; i: number }[] }[] = [];
    rows.forEach((row, i) => {
      const found = out.find((g) => g.name === row.group);
      if (found) found.items.push({ row, i });
      else out.push({ name: row.group, items: [{ row, i }] });
    });
    return out;
  }, [rows]);

  // Which group the live row belongs to, so the path heading names where you
  // actually are rather than staying on whichever group happens to be first.
  const here = groups.find((g) => g.items.some((it) => it.i === active)) ?? groups[0];
  const posInGroup = (here?.items.findIndex((it) => it.i === active) ?? 0) + 1;

  return (
    // Full-bleed at every size, and a full screen tall on a wide one — the
    // reference gives its index the whole viewport, and so does this.
    <div
      data-stage-live={touch ? "" : undefined}
      className="relative overflow-hidden bg-[#101418] min-[66rem]:min-h-[calc(100svh-3.5rem)] min-[66rem]:flex min-[66rem]:flex-col"
    >
      {/* Every backdrop is mounted at once and cross-faded by opacity. Swapping
          one img's src remounts it: the browser drops the old pixels, fetches
          the new ones and paints white in between, which reads as a flash
          rather than a transition. Stacked, the outgoing frame is still there
          to fade out of, and nothing is ever fetched mid-gesture. They are
          cheap enough to do this with — 56KB for all three — because the
          stage blurs and scrims them anyway.

          The scale is what makes it read as movement rather than a dissolve:
          the incoming frame settles from slightly larger, the way the
          reference's media does. */}
      {rows.map((row, i) => {
        const src = row.backdrop ?? row.image;
        if (!src) return null;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt=""
            aria-hidden="true"
            className="stage-bg absolute inset-0 w-full h-full object-cover blur-[12px] min-[66rem]:blur-[2vw]"
            style={
              {
                opacity: i === active ? 0.6 : 0,
                transform: `scale(${i === active ? 1.05 : 1.11})`,
              } as React.CSSProperties
            }
          />
        );
      })}
      {/* Two layers, not one. A single 105° wash reads correctly on a wide
          screen and fails on a tall narrow one: the clear end lands at the
          bottom of the list rather than to the right of it, and the last rows
          sit on a bright screenshot. The flat base guarantees contrast at any
          shape; the directional pass on top is what keeps it looking like a
          photograph rather than a grey box. */}
      <div aria-hidden="true" className="absolute inset-0 bg-[rgba(10,13,16,.40)]" />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(105deg, rgba(10,13,16,.78) 0%, rgba(10,13,16,.48) 45%, rgba(10,13,16,.04) 100%)",
        }}
      />

      <div className="relative px-6 py-8 sm:py-12 min-[66rem]:flex-1 min-[66rem]:flex min-[66rem]:flex-col min-[66rem]:py-8">
        <div className="flex items-baseline justify-between gap-6 mb-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/70">
            {label} <span className="text-white/40">›</span>{" "}
            <span className="text-white">{here?.name}</span>
          </p>
          <p data-stage-count className="text-[11px] font-mono tabular-nums text-white/70 shrink-0">
            {String(posInGroup).padStart(2, "0")} /{" "}
            {String(here?.items.length ?? 0).padStart(2, "0")}
          </p>
        </div>

        <ul ref={listRef} className="min-[66rem]:max-w-[56rem]">
          {rows.map((row, i) => {
            const live = i === active;
            return (
              <li key={row.href}>
                <Link
                  href={row.href}
                  data-stage-row
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  className="stage-row group block py-2 sm:py-2"
                  style={
                    { "--row-dim": live ? 1 : Math.max(0.52, 0.78 - Math.abs(i - active) * 0.09) } as React.CSSProperties
                  }
                >
                  {/* The live row steps forward. On a phone this is the
                      visible half of "the row you have scrolled to": the
                      accent rule alone was too quiet to read as following. */}
                  <span
                    className="inline-flex items-baseline gap-2 sm:gap-3 max-w-full transition-transform duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
                    style={{ transform: `translateX(${live ? "8px" : "0px"})` }}
                  >
                    <span
                      // Oswald 700: condensed like Bebas but with a real bold
                      // and a real lowercase, so the names read as names
                      // rather than as shouting. Wider than Bebas by about a
                      // third at the same size, so the size comes down to keep
                      // every row on one line — which is the whole point of
                      // the short labels.
                      // 26px on a phone, not 32: Oswald is about a third wider
                      // than Bebas at the same size, and the longest label went
                      // to two lines at 390px — which is the one thing the short
                      // labels exist to prevent.
                      className={`font-display text-[26px] sm:text-[52px] min-[66rem]:text-[clamp(52px,5vw,84px)] font-bold
                                  tracking-[0.004em] leading-[1.08]
                                  ${live ? "text-white" : "text-white/90"}`}
                    >
                      {row.short ?? row.title}
                    </span>
                    <span className="text-[11px] sm:text-[13px] font-mono tabular-nums text-white/55 shrink-0">
                      &apos;{row.year}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`shrink-0 grid place-items-center w-5 h-5 sm:w-6 sm:h-6 rounded
                                  bg-[var(--stage-accent)] text-[#101418] text-[12px] leading-none
                                  transition-opacity duration-200 ${live ? "opacity-100" : "opacity-0"}`}
                    >
                      ↗
                    </span>
                  </span>
                  {/* The accent rule, drawn under the live row only, growing
                      from the left the way the reference draws it. */}
                  <span
                    aria-hidden="true"
                    className="block h-[2px] mt-1 origin-left bg-[var(--stage-accent)]
                               transition-transform duration-300 ease-[var(--ease-out)]"
                    style={{ transform: `scaleX(${live ? 1 : 0})` }}
                  />
                  {!live && <span aria-hidden="true" className="block h-px mt-1 bg-white/12" />}
                </Link>
              </li>
            );
          })}
        </ul>

        <p
          data-stage-method
          className="mt-7 min-[66rem]:mt-auto min-[66rem]:pt-7 text-[11px] leading-[1.7] text-white/60 max-w-[46ch]"
        >
          {shown?.method}
        </p>
      </div>
    </div>
  );
}
