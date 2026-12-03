// app/components/sections/PhotographySection.tsx
"use client";

import { useState } from "react";
import { photographs as fallback, type Photo, type PhotoCategory } from "@/app/data/photography";
import { SectionLabel } from "@/app/components/SectionLabel";
import { VinylPlayer } from "@/app/components/VinylPlayer";

const inline =
  "font-medium text-fg underline decoration-border-strong underline-offset-[3px] hover:decoration-[var(--accent-soft)] transition-colors duration-200";
import { PhotoViewer } from "@/app/components/PhotoViewer";
import { InkText } from "@/app/components/InkText";

const LABEL: Record<PhotoCategory, string> = {
  portraits: "Portraits",
  everyday: "Everyday",
  landscapes: "Landscapes",
};

const ORDER: PhotoCategory[] = ["portraits", "everyday", "landscapes"];

type Filter = "all" | PhotoCategory;

/**
 * `photos` comes from the studio — whatever has been put on the site from the
 * photo library. The manifest in the repository stands in while that is empty,
 * so a deployment without the table, or before the first photograph has been
 * published, shows the frames it always showed rather than an empty section.
 */
const ORIGINAL = [
  "I might snap myself in a mirror, someone laughing, a random moment, a friend’s expression. It is simply a photograph ✌️ Perhaps no one cares. Perhaps tomorrow even I won’t like it.",
  "Yet decades later someone might look at that very same frame and find something I missed the moment I pressed the shutter.",
  "Perhaps that is why Vivian Maier sits so close to the heart — not because she was a “great photographer,” but simply because she kept on taking pictures.",
  "There is more to capture, more to carry, and more of life to move through — all while knowing we can never truly control what an image means, or how long it endures.",
  "To my old soul, and to my faithful vintage Fujifilm: thank you. 📸",
];

export function PhotographySection({
  hasDarkroom = false,
  photos,
  body,
}: {
  hasDarkroom?: boolean;
  photos?: Photo[];
  /** His paragraphs from /studio → Copy; the original ones otherwise. */
  body?: string[];
}) {
  const photographs = photos?.length ? photos : fallback;
  const [filter, setFilter] = useState<Filter>("all");
  // Index runs against the filtered set, so arrows walk what is on screen.
  const [viewing, setViewing] = useState<number | null>(null);
  const visible =
    filter === "all" ? photographs : photographs.filter((p) => p.category === filter);

  // Only offer filters that actually have frames behind them, so a tab never
  // leads to an empty grid. Computed per render now that the set can change.
  const available = ORDER.filter((c) => photographs.some((p) => p.category === c));
  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    ...available.map((c) => ({ key: c as Filter, label: LABEL[c] })),
  ];

  return (
    <section data-spot id="photography" className="w-full py-24 border-t border-border section-rule">
      <div data-reveal className="frame frame-split">
        <div className="mb-16 space-y-5 text-[13px] leading-[2] text-fg-body max-w-[560px]">
          {(body?.length ? body : ORIGINAL).map((t, i, all) => (
            // The last paragraph is the sign-off, set in full ink.
            <InkText key={i} text={t} className={i === all.length - 1 ? "text-fg" : ""} />
          ))}
        </div>

        {/* The rail carries a record as well as the label: the turntable stays
            in view, sticky, while the photographs scroll past. */}
        <div className="frame-rail frame-sticky mb-8">
          <SectionLabel note={`Photography archive · ${photographs.length} photographs.`}>
            Selected photography
          </SectionLabel>
          <VinylPlayer />
        </div>

        {hasDarkroom && (
          <p className="text-[13px] leading-[2] text-fg-body mb-8 -mt-4">
            Longer pieces, where the writing and the frames go together, live
            in the{" "}
            <a href="/photo" className={inline}>
              darkroom
            </a>
            .
          </p>
        )}

        <div className="flex gap-5 mb-8 flex-wrap text-[13px]" role="group" aria-label="Filter photographs">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`transition-colors duration-300 ${
                filter === f.key
                  ? "font-medium text-fg underline decoration-border-strong underline-offset-[3px]"
                  : "text-fg-body hover:text-fg"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

      </div>

      {/* Frames break out of the reading column and fall into columns, so the
          archive reads as a contact sheet and never strands a last row. */}
      <div data-reveal className="photo-masonry">
          {visible.map((photo, i) => (
          <figure key={photo.id} className="overflow-hidden bg-bg-muted">
            <button
              type="button"
              onClick={() => setViewing(i)}
              aria-label={`Open: ${photo.alt}`}
              className="block w-full cursor-zoom-in border-0 p-0 bg-transparent transition-transform duration-150 active:scale-[0.98]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.src}
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                loading="lazy"
                className="w-full h-auto block outline outline-1 -outline-offset-1 outline-black/10"
              />
            </button>
          </figure>
          ))}
      </div>

      <PhotoViewer
        photos={visible}
        index={viewing}
        onIndex={setViewing}
        onClose={() => setViewing(null)}
      />
    </section>
  );
}
