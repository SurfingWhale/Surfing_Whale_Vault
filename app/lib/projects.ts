// app/lib/projects.ts
// Case studies, read and written the same way as posts (app/lib/writing.ts):
// one row per project in supabase/surfing-whale.sql, blocks in a jsonb column,
// the service-role client on the server only.
//
// A project carries more than a post because its page opens with a case-study
// header (CaseHeader): a kicker, the facts line, the claim, and the "made"
// rows. Those are columns rather than blocks so the home page directory can
// read the method and the group without opening every project's body.
import { dbConfigured, isUuid, table, today, unwrap } from "./db";
import { countWords, type Block } from "./writing";
import { carriesSecret } from "./scrub";

export { toSlug } from "./db";
export const configured = dbConfigured;

/** The home page directory's groups, in the order it shows them. */
export const SECTIONS = ["Built", "Spatial", "Early", "More"] as const;
export type Section = (typeof SECTIONS)[number];

export interface MadeRow {
  label: string;
  value: string;
}

export interface ProjectMeta {
  id: string;
  slug: string;
  title: string;
  short: string;
  kicker: string;
  claim: string;
  method: string;
  section: Section;
  facts: string[];
  made: MadeRow[];
  link: string;
  cover: string;
  date: string;
  published: boolean;
  words: number;
}

export interface Project extends ProjectMeta {
  blocks: Block[];
}

const META =
  "id, slug, title, short, kicker, claim, method, section, facts, made, link, cover, date, published, words";

type Row = Partial<ProjectMeta> & { id: string; slug: string; blocks?: unknown; facts?: unknown; made?: unknown };

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

const rows = (v: unknown): MadeRow[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is MadeRow => !!x && typeof x.label === "string" && typeof x.value === "string")
        .map(({ label, value }) => ({ label, value }))
    : [];

function toMeta(row: Row): ProjectMeta {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title || "Untitled",
    short: row.short ?? "",
    kicker: row.kicker ?? "",
    claim: row.claim ?? "",
    method: row.method ?? "",
    section: (SECTIONS as readonly string[]).includes(row.section ?? "") ? (row.section as Section) : "More",
    facts: strings(row.facts),
    made: rows(row.made),
    link: row.link ?? "",
    cover: row.cover ?? "",
    date: row.date ?? "",
    published: Boolean(row.published),
    words: row.words ?? 0,
  };
}

/**
 * Old addresses. Projects that were Notion rows before they got a written
 * page of their own had /work/p/<slug> URLs, which may have been shared; they
 * redirect to the page that replaced them. A project written in the studio
 * can never take one of these slugs (the API refuses it), so a redirect never
 * hides a real page.
 */
export const SUPERSEDED: Record<string, string> = {
  salespal: "/work/salespal",
  "personal-dashboard-projects": "/work/finance-dashboard",
  "padel-bintaro-isochrone-gap-analysis": "/work/padel",
  "tracker-document-tsm": "/work/tracker-doc",
  "unveiling-crime-trends-in-los-angeles": "/work/crime-la",
  "kopi-komuter-dan-komunitas-peta-dinamika-konsumsi-di-sekitar-perumahan-bintaro": "/work/coffee-access",
};

/**
 * Blocks safe to put on a public page. A block that looks like it carries a
 * credential is dropped, not redacted: half a key is still a key. The API
 * refuses to publish such a block in the first place; this is for anything
 * stored before that check existed, or written straight into the table.
 */
export function publicBlocks(blocks: Block[]): Block[] {
  return blocks.filter(
    (b) => !carriesSecret(b.text, b.caption, b.url) && (b.kind !== "embed" || embedSrc(b.url) !== null)
  );
}

/**
 * A live embed is an iframe on a public page, so its address is checked on
 * the server, not trusted from the browser: https anywhere, or a path on this
 * site (the maps in public/). Never javascript:, data: or plain http.
 */
export function embedSrc(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (/^\/(?!\/)[\w\-./%?=&#]*$/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Published projects, newest first — or all, drafts too, for the studio. */
export async function listProjects({ includeDrafts = false }: { includeDrafts?: boolean } = {}): Promise<ProjectMeta[]> {
  if (!configured()) return [];
  try {
    let query = table("surfingwhale_projects").select(META).order("date", { ascending: false }).limit(200);
    if (!includeDrafts) query = query.eq("published", true);
    return (unwrap(await query, "List projects") as Row[]).map(toMeta);
  } catch (err) {
    // Fail closed: a database that is down or paused shows no projects, and
    // the hand-written case studies carry the page alone.
    console.error("Projects list failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

export async function getProject(slug: string): Promise<Project | null> {
  if (!configured() || !slug) return null;
  try {
    const row = unwrap(
      await table("surfingwhale_projects").select(`${META}, blocks`).eq("slug", slug).maybeSingle(),
      "Read project"
    ) as Row | null;
    if (!row) return null;
    return { ...toMeta(row), blocks: Array.isArray(row.blocks) ? (row.blocks as Block[]) : [] };
  } catch (err) {
    console.error("Project read failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** Inserts on first save, updates by id after that. */
export async function saveProject(p: Omit<Project, "id" | "words"> & { id?: string }): Promise<{ id: string }> {
  const firstImage = p.blocks.find((b) => b.kind === "image")?.url;
  const row = {
    slug: p.slug,
    title: p.title.slice(0, 200),
    short: p.short.slice(0, 40),
    kicker: p.kicker.slice(0, 120),
    claim: p.claim.slice(0, 1200),
    method: p.method.slice(0, 200),
    section: p.section,
    facts: p.facts.slice(0, 8).map((f) => f.slice(0, 80)),
    made: p.made.slice(0, 10).map((m) => ({ label: m.label.slice(0, 40), value: m.value.slice(0, 300) })),
    link: p.link.slice(0, 500),
    date: p.date || today(),
    published: p.published,
    cover: p.cover || firstImage || "",
    words: countWords(p.blocks),
    blocks: p.blocks,
  };

  if (p.id) {
    if (!isUuid(p.id)) throw new Error("That project does not exist.");
    const saved = unwrap(
      await table("surfingwhale_projects").update(row).eq("id", p.id).select("id").maybeSingle(),
      "Update project"
    ) as { id: string } | null;
    if (!saved) throw new Error("That project does not exist any more.");
    return saved;
  }
  return unwrap(await table("surfingwhale_projects").insert(row).select("id").single(), "Create project") as {
    id: string;
  };
}

/** Titles of the projects a library photograph sits in, drafts included. */
export async function projectsUsing(url: string): Promise<string[]> {
  if (!configured()) return [];
  // Same jsonb-containment shape as postsUsing in writing.ts.
  const found = unwrap(
    await table("surfingwhale_projects")
      .select("title")
      .contains("blocks", JSON.stringify([{ kind: "image", url }])),
    "Find projects using a photo"
  ) as { title: string }[];
  return found.map((r) => r.title || "Untitled");
}

export async function deleteProject(id: string): Promise<void> {
  if (!isUuid(id)) throw new Error("That project does not exist.");
  unwrap(await table("surfingwhale_projects").delete().eq("id", id), "Delete project");
}
