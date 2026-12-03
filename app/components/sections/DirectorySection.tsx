// app/components/sections/DirectorySection.tsx
// Server Component — the rows are a fixed list, so nothing is fetched here.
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
import { getProjects, type NotionProject } from "@/app/lib/notion";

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
 * A Notion row, as a directory row.
 *
 * WHY THIS EXISTS. The rows above are typed into this file, so the most
 * visible list on the site — the dark stage on / — could only be changed by
 * editing TypeScript. A project added in Notion got its own page and a card
 * further down, and never reached the one place a visitor actually looks.
 * Adding a project should not need a code change, so every row that passes
 * the publishing gate now appears here too, after the hand-written ones.
 *
 * getProjects already applies the full gate (PUBLISHING-RULES §3) and drops
 * superseded rows, so nothing appears twice and nothing restricted appears at
 * all. If Notion is unreachable it returns [], and the stage shows exactly the
 * hand-written rows it showed before — fail-closed.
 */
function fromNotion(p: NotionProject): WorkRow {
  // The stage sets names at display size and wants them on one line, so the
  // short name is the title up to its first dash or colon: "Padel Bintaro —
  // Isochrone & Gap Analysis" stands as "Padel Bintaro". The full title still
  // runs on the project's own page.
  const short = p.title.split(/\s[—–-]\s|:\s/)[0].trim();
  const real = p.image && !p.image.includes("placeholder") ? p.image : undefined;
  return {
    href: `/work/p/${p.slug}`,
    title: p.title,
    short: short.length <= 24 ? short : undefined,
    year: p.date ? p.date.slice(2, 4) : "",
    method: p.type || "From the notebook",
    group: "More",
    image: real,
    backdrop: real,
    alt: real ? p.title : undefined,
  };
}

export async function DirectorySection() {
  const rows = [...ROWS, ...(await getProjects().catch(() => [])).map(fromNotion)];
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
