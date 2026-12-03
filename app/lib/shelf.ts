// app/lib/shelf.ts
// The portfolio as the home page shows it: one list, read by both the index
// (DirectorySection) and the folder decks (ProjectSection), so a card set in
// the studio appears in both, in the same order, on the same shelf.
//
// It used to be two hand-typed arrays in two component files — which is why
// a project could only be added, moved between sections or given its own
// pictures by editing code. Now every card is a row in surfingwhale_projects,
// edited in /studio → Projects. The list below is only the fallback: what the
// page shows when the database cannot be reached, so a paused database costs
// the newest projects rather than the whole section.
import { TRACKS, TRACK_LABEL, byShelf, cardHref, listProjects, type ProjectMeta, type Sheet, type Track } from "./projects";

export interface ShelfCard {
  href: string;
  title: string;
  /** One or two words for the index, where names sit on one line. */
  short?: string;
  /** Two digits: '26. */
  year: string;
  /** The line under the name: what kind of work it is. */
  method: string;
  track: Track;
  featured: boolean;
  sheets: Sheet[];
  backdrop?: string;
  mark?: string;
}

export { TRACKS, TRACK_LABEL };

export function fromProject(p: ProjectMeta): ShelfCard {
  const short = (p.short || p.title.split(/\s[—–-]\s|:\s/)[0]).trim();
  const sheets = p.sheets.length ? p.sheets : p.cover ? [{ src: p.cover, alt: p.title }] : [];
  return {
    href: cardHref(p),
    title: p.title,
    short: short.length <= 24 ? short : undefined,
    year: p.date ? p.date.slice(2, 4) : "",
    method: p.method || p.kicker,
    track: p.track,
    featured: p.featured,
    sheets,
    backdrop: p.backdrop || sheets[0]?.src,
    mark: p.mark || undefined,
  };
}

const s = (src: string, alt: string): Sheet => ({ src, alt });

/** The cards as they stood before they moved to the database. */
export const FALLBACK: ShelfCard[] = [
  {
    href: "/work/finance-dashboard", title: "A ledger that behaves like a product", short: "Finance dashboard",
    year: "26", method: "Double-entry GL · reconciliation, prorate on working days, forecasting",
    track: "apps", featured: true, sheets: [], backdrop: "/work/stage/finance.jpg",
  },
  {
    href: "/work/dalrs", title: "Tahu siapa memegang setiap barang, setiap saat", short: "DALRS",
    year: "26", method: "Product · asset custody, hand-over with evidence, monthly reconciliation",
    track: "apps", featured: false,
    sheets: [
      s("/work/dalrs/app-dashboard.webp", "The DALRS dashboard."),
      s("/work/dalrs/app-movements.webp", "The hand-over screen."),
      s("/work/dalrs/app-reconciliation.webp", "A monthly reconciliation."),
    ],
  },
  {
    href: "/work/salespal", title: "The CRM opens with a form. This one opens with today.", short: "SalesPal",
    year: "26", method: "Product · a PWA that reads the WhatsApp chat instead of asking for it",
    track: "apps", featured: false,
    sheets: [
      s("/work/sheets/salespal-1.jpg", "SalesPal's home screen."),
      s("/work/sheets/salespal-2.jpg", "The potential score."),
      s("/work/sheets/salespal-3.jpg", "A customer profile built from a chat export."),
    ],
    backdrop: "/work/salespal/reel-poster-960.webp",
  },
  {
    href: "/work/tracker-doc", title: "TrackerDoc", short: "TrackerDoc",
    year: "26", method: "Internal tool · Sheets and Apps Script, an approval queue",
    track: "apps", featured: false,
    sheets: [s("/work/tracker/approval-flow.svg", "The document approval flow.")],
  },
  {
    href: "/work/padel", title: "Padel, and the moat nobody has dug", short: "Padel",
    year: "26", method: "Gap analysis · 140 courts against BPS population, 22 kelurahan",
    track: "data", featured: true, sheets: [],
  },
  {
    href: "/work/coffee-access", title: "15 minutes to coffee", short: "Tomoro",
    year: "25", method: "Isochrone · drive-time bands against where people live",
    track: "data", featured: false,
    sheets: [
      s("/work/sheets/coffee-1.jpg", "Drive-time bands over Jabodetabek."),
      s("/work/sheets/coffee-3.jpg", "Drive-time bands over Jabodetabek."),
      s("/work/sheets/coffee-2.jpg", "Drive-time bands over Jabodetabek."),
    ],
    backdrop: "/work/stage/coffee.jpg",
  },
  {
    href: "/work/crime-la", title: "Reading Los Angeles by its crime reports", short: "Crime LA",
    year: "23", method: "Early work · pandas, folium, EDA and prediction",
    track: "early", featured: false,
    sheets: [
      s("/work/sheets/crime-1.jpg", "Charts from the Los Angeles crime analysis."),
      s("/work/sheets/crime-3.jpg", "Charts from the Los Angeles crime analysis."),
      s("/work/sheets/crime-2.jpg", "Charts from the Los Angeles crime analysis."),
    ],
    backdrop: "/work/stage/crime.jpg",
  },
];

/**
 * The shelf. From the database when it answers with anything; the fallback
 * when it does not. Never a mix — a mix would show a card twice the moment
 * the hand-written pages are seeded as rows.
 */
export async function getShelf(): Promise<ShelfCard[]> {
  const rows = await listProjects();
  if (rows.length === 0) return FALLBACK;
  return [...rows].sort(byShelf).map(fromProject);
}

/** Cards grouped by track, in track order, empty tracks dropped. */
export function byTrack(cards: ShelfCard[]): { track: Track; label: string; cards: ShelfCard[] }[] {
  return TRACKS.map((track) => ({
    track,
    label: TRACK_LABEL[track],
    cards: cards.filter((c) => c.track === track).sort((a, b) => Number(b.featured) - Number(a.featured)),
  })).filter((g) => g.cards.length > 0);
}
