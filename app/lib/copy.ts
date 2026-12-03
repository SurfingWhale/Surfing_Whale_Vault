// app/lib/copy.ts
// The home page's words, editable in /studio → Copy.
//
// Every line below was typed into a component file — and most of them were
// written by me, not by him, which is the complaint this answers: "yang nulis
// lo, nuansanya slop, gw gabisa edit isi content." Each one is now a field.
// The default is the wording as it stood, so nothing on the page changes
// until he changes it; clearing a field puts the default back.
//
// Stored in surfingwhale_copy as key → text, only for the fields he has
// actually changed. Read on the server; if the table is missing or the
// database is down, every field is its default — the page never goes blank
// over a sentence.
import { dbConfigured, table, unwrap } from "./db";

export interface CopyField {
  key: string;
  /** Where on the page it is, for the studio's grouping. */
  group: string;
  label: string;
  hint?: string;
  default: string;
  /** A paragraph rather than a line. */
  long?: boolean;
  max: number;
}

export const COPY_FIELDS: CopyField[] = [
  // ── First screen, data mode ───────────────────────────────────────────
  { key: "hero.analyst.kicker", group: "First screen — Data", label: "Kicker", hint: "Under your name", default: "Data Analyst · Accounting background", max: 80 },
  { key: "hero.analyst.tagline", group: "First screen — Data", label: "Tagline", hint: "The one sentence beside your name", default: "I like building things that tell a story rather than report a number.", max: 160 },
  { key: "hero.analyst.plate", group: "First screen — Data", label: "Plate label", hint: "The small line above your name", default: "Plate 01 — drive-time bands, Jabodetabek", max: 80 },
  { key: "hero.analyst.caption", group: "First screen — Data", label: "What the map shows", long: true, default: "Drive-time bands around every Tomoro branch in Jabodetabek, laid over where people live. The finding was not the coffee — it was that almost every branch sits on a road you drive rather than a corridor you commute along.", max: 400 },
  { key: "hero.analyst.bio", group: "First screen — Data", label: "How you work", long: true, default: "Most of it starts as a question — why is this happening, what is actually going on, does this add up. The work is turning something blurry into something that can be seen, compared and argued with. The tool comes after the question, not before it.", max: 500 },
  { key: "hero.analyst.cta", group: "First screen — Data", label: "Link text", default: "Read how it was made", max: 60 },

  // ── First screen, photographs mode ────────────────────────────────────
  { key: "hero.capture.kicker", group: "First screen — Photographs", label: "Kicker", default: "Joie de Vivre", max: 80 },
  { key: "hero.capture.tagline", group: "First screen — Photographs", label: "Tagline", default: "I love capturing moments — joie de vivre.", max: 160 },
  { key: "hero.capture.plate", group: "First screen — Photographs", label: "Plate label", default: "Plate 01 — Cilincing, 35mm", max: 80 },
  { key: "hero.capture.caption", group: "First screen — Photographs", label: "What the photograph shows", long: true, default: "One frame, and the reason the other half of this site exists.", max: 400 },
  { key: "hero.capture.bio", group: "First screen — Photographs", label: "How you work", long: true, default: "It is simply a photograph. Perhaps no one cares — I keep taking them anyway.", max: 500 },
  { key: "hero.capture.cta", group: "First screen — Photographs", label: "Link text", default: "See the rest", max: 60 },

  // ── Section headlines ─────────────────────────────────────────────────
  { key: "index.note", group: "Section headlines", label: "Index", hint: "The first sentence is set large", default: "Everything with a page of its own.", max: 200 },
  { key: "activity.note", group: "Section headlines", label: "Activity", default: "Published notebooks.", max: 200 },
  { key: "testament.note", group: "Section headlines", label: "Testament", default: "Why this site exists.", max: 200 },
  { key: "guest.note", group: "Section headlines", label: "Guest notes", default: "Anyone can write in here — a hello, a question, a correction. Notes show up below once I have read them.", max: 300 },
  { key: "contact.note", group: "Section headlines", label: "Get in touch", default: "If something here is useful, wrong, or worth arguing about — say so. I answer everything.", max: 300 },

  // ── Longer text ───────────────────────────────────────────────────────
  { key: "about.body", group: "About and testament", label: "About", long: true, default: "Accounting first, then data. That order matters: I learned to care whether a number reconciles before I learned to plot one. Most of what is here started because something looked off and I wanted to know why.", max: 1200 },
  { key: "testament.pull", group: "About and testament", label: "Testament quote", hint: "On the home page", long: true, default: "A thing does not need to be impressive to deserve a place in the archive.", max: 300 },
  { key: "photography.body", group: "About and testament", label: "Photography", hint: "A blank line starts a new paragraph", long: true, default: [
    "I might snap myself in a mirror, someone laughing, a random moment, a friend’s expression. It is simply a photograph ✌️ Perhaps no one cares. Perhaps tomorrow even I won’t like it.",
    "Yet decades later someone might look at that very same frame and find something I missed the moment I pressed the shutter.",
    "Perhaps that is why Vivian Maier sits so close to the heart — not because she was a “great photographer,” but simply because she kept on taking pictures.",
    "There is more to capture, more to carry, and more of life to move through — all while knowing we can never truly control what an image means, or how long it endures.",
    "To my old soul, and to my faithful vintage Fujifilm: thank you. 📸",
  ].join("\n\n"), max: 3000 },
];

export type Copy = Record<string, string>;

const FIELD = new Map(COPY_FIELDS.map((f) => [f.key, f]));
export const isCopyKey = (k: string) => FIELD.has(k);

export const defaults = (): Copy => Object.fromEntries(COPY_FIELDS.map((f) => [f.key, f.default]));

/** Every field: his wording where he has set one, the default elsewhere. */
export async function getCopy(): Promise<Copy> {
  const out = defaults();
  if (!dbConfigured()) return out;
  try {
    const rows = unwrap(await table("surfingwhale_copy").select("key, value"), "Read copy") as {
      key: string;
      value: string;
    }[];
    for (const r of rows) if (FIELD.has(r.key) && r.value.trim()) out[r.key] = r.value;
  } catch (err) {
    console.error("Copy read failed:", err instanceof Error ? err.message : err);
  }
  return out;
}

/** Only what differs from the default is stored; the rest is deleted. */
export async function saveCopy(values: Copy): Promise<void> {
  const keep: { key: string; value: string }[] = [];
  const drop: string[] = [];
  for (const [key, raw] of Object.entries(values)) {
    const f = FIELD.get(key);
    if (!f) continue;
    const value = String(raw ?? "").replace(/\r\n/g, "\n").trim().slice(0, f.max);
    if (!value || value === f.default) drop.push(key);
    else keep.push({ key, value });
  }
  if (keep.length) unwrap(await table("surfingwhale_copy").upsert(keep, { onConflict: "key" }), "Save copy");
  if (drop.length) unwrap(await table("surfingwhale_copy").delete().in("key", drop), "Reset copy");
}

/** Paragraphs from a long field: a blank line between them. */
export const paragraphs = (s: string) => s.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
