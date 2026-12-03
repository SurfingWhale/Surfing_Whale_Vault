// app/components/sections/DirectorySection.tsx
// Server Component — the hand-written rows below, plus the projects written in /studio.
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
import { listProjects, type ProjectMeta } from "@/app/lib/projects";

// Grouped by the kind of claim the work makes, not by date. "Spatial" and
// "Built" are two different things to be able to do, and a reader deciding
// whether to keep reading is usually asking which of them they came for.
// Ordered so the strongest cluster leads; rows keep their order inside it.
const ROWS: WorkRow[] = [
  {
    href: "/work/finance-dashboard",
    title: "A ledger that behaves like a product",
    short: "Finance dashboard",
    year: "26",
    method: "Double-entry GL · reconciliation, prorate on working days, forecasting",
    group: "Built",
    image: "/work/finance/01-beranda.jpg",
    backdrop: "/work/stage/finance.jpg",
    alt: "The finance dashboard's home screen.",
  },
  {
    href: "/work/dalrs",
    title: "Tahu siapa memegang setiap barang, setiap saat",
    short: "DALRS",
    year: "26",
    method: "Product · asset custody, hand-over with evidence, monthly reconciliation",
    group: "Built",
    image: "/work/dalrs/app-dashboard.webp",
    alt: "The DALRS dashboard: 36 assets, who holds them, and what needs attention.",
  },
  {
    href: "/work/salespal",
    title: "The CRM opens with a form. This one opens with today.",
    short: "SalesPal",
    year: "26",
    method: "Product · a PWA that reads the WhatsApp chat instead of asking for it",
    group: "Built",
    // The film's poster frame, which is already the one image that states what
    // the product does: the thread on the left, the record read out of it on
    // the right. The 960px cut is the stage's backdrop for the same reason the
    // others use one — it is blurred and scrimmed there, so full resolution is
    // bytes nobody sees.
    image: "/work/salespal/reel-poster.webp",
    backdrop: "/work/salespal/reel-poster-960.webp",
    alt: "A WhatsApp thread beside the lead record read out of it: who, what position, how long, how much.",
  },
  {
    href: "/work/padel",
    title: "Padel, and the moat nobody has dug",
    short: "Padel",
    year: "26",
    method: "Gap analysis · 140 courts against BPS population, 22 kelurahan",
    group: "Spatial",
  },
  {
    href: "/work/coffee-access",
    title: "15 minutes to coffee",
    short: "Tomoro",
    year: "25",
    method: "Isochrone · drive-time bands against where people live",
    group: "Spatial",
    image: "/work/sheets/coffee-1.jpg",
    backdrop: "/work/stage/coffee.jpg",
    alt: "Drive-time bands over Jabodetabek.",
  },
  {
    href: "/work/crime-la",
    title: "Reading Los Angeles by its crime reports",
    short: "Crime LA",
    year: "23",
    method: "Early work · pandas, folium, EDA and prediction",
    group: "Early",
    image: "/work/sheets/crime-1.jpg",
    backdrop: "/work/stage/crime.jpg",
    alt: "Charts from the Los Angeles crime analysis.",
  },
  {
    href: "/work/tracker-doc",
    title: "TrackerDoc",
    short: "TrackerDoc",
    year: "26",
    method: "Internal tool · Sheets and Apps Script, an approval queue",
    group: "Built",
    image: "/work/tracker/approval-flow.svg",
    alt: "The document approval flow.",
  },
];

/**
 * A project written in /studio → Projects, as a directory row.
 *
 * The rows above are typed into this file; these are not, so a new study
 * reaches the one list a visitor actually looks at without a code change. It
 * sits in the group chosen for it in the studio, after the hand-written rows
 * of that group. If the database is down or paused, listProjects returns []
 * and the stage shows exactly the hand-written rows — fail-closed.
 */
function fromProject(p: ProjectMeta): WorkRow {
  // The stage sets names at display size on one line. Without a short name
  // the title is cut at its first dash or colon, and dropped if still long.
  const short = (p.short || p.title.split(/\s[—–-]\s|:\s/)[0]).trim();
  return {
    href: `/work/p/${p.slug}`,
    title: p.title,
    short: short.length <= 24 ? short : undefined,
    year: p.date ? p.date.slice(2, 4) : "",
    method: p.method || p.kicker || "Case study",
    group: p.section,
    image: p.cover || undefined,
    backdrop: p.cover || undefined,
    alt: p.cover ? p.title : undefined,
  };
}

/** Each written project goes in after the last hand-written row of its group,
 *  or at the end when its group has none yet. Groups keep their order. */
function merge(rows: WorkRow[], extra: WorkRow[]): WorkRow[] {
  const out = [...rows];
  for (const row of extra) {
    let at = -1;
    out.forEach((r, i) => { if (r.group === row.group) at = i; });
    if (at < 0) out.push(row);
    else out.splice(at + 1, 0, row);
  }
  return out;
}

export async function DirectorySection() {
  const rows = merge(ROWS, (await listProjects()).map(fromProject));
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
          <SectionLabel note="Everything with a page of its own.">Index</SectionLabel>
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
