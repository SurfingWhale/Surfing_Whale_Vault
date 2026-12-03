// app/components/sections/DirectorySection.tsx
// Server Component — the shelf (app/lib/shelf.ts), as set in /studio → Projects.
//
// An index of the written-up work, above the cards rather than instead of
// them. The cards are the display: they fan, they hold three sheets each, they
// are the part worth looking at. What they are not is scannable — six tiles
// is two screens, and a visitor who wants to know the shape of the work before
// committing to any of it has nowhere to look. This is that place. One line
// per study, the year, the method, and the picture of whichever row you are
// on; then the cards below, unchanged.
import { type WorkRow } from "@/app/components/WorkIndex";
import { WorkStage } from "@/app/components/WorkStage";
import { SectionLabel } from "@/app/components/SectionLabel";
import { byTrack, getShelf, type ShelfCard } from "@/app/lib/shelf";

// Grouped by track — data analysis, apps, early work — because a data study
// and an app make two different claims and a reader usually came for one of
// them. Which track a project sits on, and its order there, is set in
// /studio → Projects; nothing here is typed in by hand any more.
function toRow(c: ShelfCard, group: string): WorkRow {
  const picture = c.sheets[0]?.src;
  return {
    href: c.href,
    title: c.title,
    short: c.short,
    year: c.year,
    method: c.method,
    group,
    image: picture ?? c.backdrop,
    backdrop: c.backdrop ?? picture,
    alt: picture ? c.sheets[0]?.alt || c.title : undefined,
  };
}

export async function DirectorySection({ note = "Everything with a page of its own." }: { note?: string }) {
  const rows = byTrack(await getShelf()).flatMap((g) => g.cards.map((c) => toRow(c, g.label)));
  return (
    <section
      data-spot
      id="directory"
      className="w-full pt-24 border-t border-border min-[66rem]:pt-0 min-[66rem]:border-t-0"
    >
      {/* On a phone the label introduces the stage. On a wide screen the
          stage's own path heading does that job, the way the reference's
          does, and the label stays for screen readers only. */}
      <div className="min-[66rem]:sr-only">
        <div data-reveal className="frame">
          <SectionLabel note={note}>Index</SectionLabel>
        </div>
      </div>
      {/* Edge to edge, not boxed in the column: the work is the backdrop, and
          a backdrop with a margin round it is a card. */}
      <div data-reveal>
        <WorkStage label="Work" rows={rows} />
      </div>
    </section>
  );
}
