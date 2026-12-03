// app/lib/notion.ts
import { PROJECTS_DB, PROJECTS_DB_DEFAULT } from "./notionIds";
import { storageHost } from "./storage";

/**
 * Anything that marks a row as not-for-publication. The site reads a Notion
 * database a person edits by hand, so "is this publishable?" cannot rest on
 * one tag being right — a row marked restricted in any of the ways a person
 * would naturally mark it must never reach the site.
 *
 * Checked against the title, the icon, every tag, and the Citation field.
 */
const RESTRICTED =
    /🔒|🚫|\brestricted\b|\bconfidential\b|\binternal[\s-]*(only|use)?\b|\bprivate\b|\brahasia\b|\binternal\b|\bnda\b|jangan\s+di[\s-]*publish|do\s+not\s+publish|not\s+for\s+publication/i;

/**
 * True if the row carries any not-for-publication marker. Fails closed: an
 * unreadable page counts as restricted, because the cost of hiding one
 * publishable project is nothing next to the cost of showing one that is not.
 */
export function isRestricted(page: any): boolean {
    try {
    // Optional chaining never throws, so an unreadable page would otherwise
    // slip through as "no markers found". A row the code cannot read is a row
    // whose markers the code cannot read.
    const props = page?.properties;
    if (!props || typeof props !== "object") return true;

    const title = props.Name?.title?.[0]?.plain_text ?? "";
    const citation = (props.Citation?.rich_text ?? [])
        .map((t: any) => t.plain_text)
        .join(" ");
    const tags: string[] = props.Tags?.multi_select?.map((t: any) => t.name) ?? [];
    const icon =
        page?.icon?.emoji ?? page?.icon?.external?.url ?? page?.icon?.file?.url ?? "";
    const subGroup = props["Sub Group"]?.status?.name ?? "";
    // Status is deliberately NOT read. The merge set it to Restricted in bulk,
    // including on rows explicitly marked Visibility = Public, so it carried a
    // migration's default rather than anyone's decision. Visibility is the one
    // property set by hand, and the one that speaks. See PUBLISHING-RULES §2.
    const note = (props["Restriction Note"]?.rich_text ?? [])
        .map((t: any) => t.plain_text)
        .join(" ");

    // The note explains a decision already recorded in Visibility/Status, so
    // it is read for markers but must not be the thing that hides a row —
    // otherwise "cleared: was internal, now rewritten" would withhold forever.
    void note;

    return [title, citation, icon, subGroup, ...tags].some(
        (v) => typeof v === "string" && RESTRICTED.test(v)
    );
    } catch {
    return true;
    }
    }

    /**
     * Citation holds a link on most rows, but it is a free-text field, so it
     * also holds notes. Rendering a note as an href produced a live anchor whose
     * address was the words "INTERNAL / RESTRICTED".
     */
    function publicLink(raw: string): string {
    const v = raw.trim();
    return /^https?:\/\//i.test(v) ? v : "";
    }

    /**
     * Image is a free-text URL field too, and whatever it holds becomes an
     * <img src> — a request the visitor's browser makes, to whatever host is
     * named. One row points at a personal GitHub Pages domain, which would put
     * that hostname in the network tab of everyone who loaded the page.
     *
     * So: an allowlist of hosts the site is willing to make a visitor call.
     * Everything else falls back to the placeholder. Naming the hosts we trust
     * needs no list of the hosts we do not, which keeps the private domain out
     * of this file and out of the source map built from it.
     */
    const IMAGE_HOSTS = ["res.cloudinary.com", "images.unsplash.com", storageHost()].filter(
        (h): h is string => Boolean(h)
    );

    function publicImage(raw: string): string {
    const v = (raw ?? "").trim();
    if (!v) return PLACEHOLDER;
    if (v.startsWith("/")) return v; // served by this site
    try {
        const { protocol, hostname } = new URL(v);
        if (protocol !== "https:") return PLACEHOLDER;
        return IMAGE_HOSTS.includes(hostname) ? v : PLACEHOLDER;
    } catch {
        return PLACEHOLDER;
    }
    }

    const PLACEHOLDER = "/images/placeholder.png";

/**
 * The one property that decides publication. Visibility must say Public — a
 * blank stays off the site, so a row nobody has classified yet is hidden by
 * default rather than published by default. That is the whole point: the
 * previous design published anything tagged #Finished and left "should this be
 * public?" to be inferred from prose the code never read.
 */
const PUBLIC = "Public";

/**
 * The merge renamed the title column from Name to Nama. Reading only one of
 * them turns every project into "Untitled" the moment the database changes
 * shape, and an untitled row still publishes — so read either, and let the
 * rename be a non-event.
 */
function titleOf(page: any): string {
    const props = page?.properties ?? {};
    const t = props.Nama?.title ?? props.Name?.title ?? [];
    return t.map((x: any) => x.plain_text).join("");
}

export interface NotionProject {
    id: string;
    /** Derived from the title, not stored in Notion — the shareable URL. */
    slug: string;
    title: string;
    link: string;
    tags: string[];
    image: string;
    date: string;
    subGroup: string;
    /** Project Type, e.g. "Data Analysis/Python". Shown as the method line in
        the homepage directory, where a row has to say what kind of work it is. */
    type: string;
    }

    /**
     * The page id is a UUID, which makes an ugly link and leaks the Notion
     * page. Titles are short and unique enough in one portfolio, so the slug
     * comes from there; a title that slugs to nothing falls back to the id.
     */
    export function slugify(title: string): string {
    const slug = title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80);
    return slug || "";
    }

    export interface NotionBlock {
    type: string;
    text?: string;
    language?: string; // for code blocks
    url?: string;      // for images
    caption?: string;
    }

    /**
     * One query, with one recovery.
     *
     * A configured id can stop existing — merging databases in Notion leaves
     * the old one resolving to a 404 while every row lives somewhere else, and
     * the site then reads as broken code rather than stale config. So a
     * "could not find" is retried once against the id this repo knows, and says
     * so in the log. Only that error: an auth failure or a sharing problem must
     * keep failing, because retrying elsewhere would hide the real cause.
     */

/**
 * fetch, but a transport failure is a value rather than an exception.
 *
 * Every call in this file already degrades politely when Notion ANSWERS
 * badly — a 404 or a 401 logs and returns nothing. None of them handled
 * Notion not answering at all, and the difference is not academic: a DNS
 * failure threw out of `getProjects`, through the home page's render, and
 * killed `next build` with "Error occurred prerendering page /". A portfolio
 * that cannot be deployed while a third-party API is unreachable is a
 * portfolio with someone else's uptime in its release process.
 *
 * `null` means "could not reach Notion", which every caller treats the way it
 * already treats a bad response: log it, publish nothing. That is fail-closed
 * — an unreachable Notion can never cause a Restricted row to appear, because
 * nothing appears.
 */
async function reach(input: string, init?: RequestInit): Promise<Response | null> {
  try {
    return await fetch(input, init);
  } catch (err) {
    console.error(
      "Notion unreachable:",
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}

    async function queryProjects(databaseId: string): Promise<Response | null> {
    return reach(
        `https://api.notion.com/v1/databases/${databaseId}/query`,
        {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.NOTION_API_KEY}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            filter: {
            property: "Tags",
            multi_select: { contains: "#Finished" },
            },
        }),
        // One minute, not an hour. Visibility is a safety control, and a
        // safety control you cannot see take effect is one you cannot trust:
        // an hour of "I marked it Restricted, why is it still up?" is exactly
        // the wrong feeling to design in. A portfolio's read volume makes the
        // extra Notion calls free.
        next: { revalidate: 60 },
        }
    );
    }

    /**
     * Notion rows that now have a written-up page of their own on this site.
     * A row here is not published as a project card and has no /work/p/<slug>
     * of its own — the page superseding it is the only copy.
     *
     * It is keyed by slug rather than matched by a regular expression on the
     * title, which is what this was before. Two of the six duplicates got
     * through that: "SalesPAL" matched nothing in the pattern, and the coffee
     * study is filed in Notion as "Kopi, Komuter, dan Komunitas", which shares
     * no word with "coffee-access". A regular expression silently covers the
     * rows somebody thought of; a slug map is a list you can read and count.
     *
     * The value is the page that replaced the row, and it is used: a shared
     * /work/p/<slug> link redirects there rather than going to a 404, because
     * the modal on the home page has a Copy link button and those links exist.
     */
    export const SUPERSEDED: Record<string, string> = {
        salespal: "/work/salespal",
        "personal-dashboard-projects": "/work/finance-dashboard",
        "padel-bintaro-isochrone-gap-analysis": "/work/padel",
        "tracker-document-tsm": "/work/tracker-doc",
        "unveiling-crime-trends-in-los-angeles": "/work/crime-la",
        "kopi-komuter-dan-komunitas-peta-dinamika-konsumsi-di-sekitar-perumahan-bintaro":
        "/work/coffee-access",
    };

    /**
     * SUPERSEDED read backwards: the page a reader is on, to the Notion row it
     * replaced. Derived rather than typed out a second time — two hand-kept
     * copies of the same mapping is a way to publish the wrong row's notes
     * under the right page's heading.
     */
    const NOTES_FOR: Record<string, string> = Object.fromEntries(
        Object.entries(SUPERSEDED).map(([slug, path]) => [path, slug])
    );

    /**
     * Every row that passes the publishing gate — §3 of PUBLISHING-RULES, all
     * three conditions — whether or not a hand-written page has replaced it.
     *
     * Split out from getProjects so the gate has exactly one implementation.
     * A superseded row is still private content, and the page that replaced it
     * now shows its notes (getProjectNotes below); two copies of a three-part
     * safety check, one per caller, is how they drift.
     */
    export async function getPublishableRows(): Promise<NotionProject[]> {
    const configured = PROJECTS_DB();
    let res = await queryProjects(configured);

    // Could not reach Notion at all. Nothing is published, and the build
    // carries on with an empty project list rather than failing.
    if (!res) return [];

    if (!res.ok) {
        const body = await res.text();
        const missing = res.status === 404 && body.includes("object_not_found");

        if (missing && configured !== PROJECTS_DB_DEFAULT) {
        console.warn(
            `Notion database ${configured} no longer exists — falling back to ` +
            `${PROJECTS_DB_DEFAULT}. Update NOTION_DATABASE_ID to stop this.`
        );
        res = await queryProjects(PROJECTS_DB_DEFAULT);
        if (!res || !res.ok) {
            console.error("Notion API error after fallback:", res ? await res.text() : "unreachable");
            return [];
        }
        } else {
        console.error("Notion API error:", body);
        return [];
        }
    }

    const data = await res.json();
    const rows: any[] = data.results ?? [];

    // The tag says "this is finished". It does not say "this may be published",
    // and a row can be both finished and confidential.
    const publishable = rows.filter((page) => {
        const name = titleOf(page) || page?.id;
        const visibility = page?.properties?.Visibility?.select?.name ?? "";
        const tags: string[] =
        page?.properties?.Tags?.multi_select?.map((t: any) => t.name) ?? [];

        // The query already asks Notion for #Finished, but a filter sent over
        // the wire is a request, not a guarantee — one edit to the body and
        // unfinished work publishes with nothing here to stop it. The rules
        // name three conditions; all three are checked in this file.
        if (!tags.includes("#Finished")) {
        console.warn(`Withheld "${name}": not tagged #Finished`);
        return false;
        }

        if (visibility !== PUBLIC) {
        console.warn(
            `Withheld "${name}": Visibility is ${visibility || "unset"}, not ${PUBLIC}`
        );
        return false;
        }
        // Belt and braces. Visibility is the gate; the text markers stay as a
        // second net, because a row can be marked Public by mistake and the
        // padlock in its title is then the last thing standing.
        if (isRestricted(page)) {
        console.warn(`Withheld "${name}": marked Public but carries a restriction marker`);
        return false;
        }
        return true;
    });

    return publishable.map((page: any) => ({
        id: page.id,
        slug: slugify(titleOf(page)) || String(page.id).replace(/-/g, ""),
        title: titleOf(page) || "Untitled",
        // The merged database has a proper URL column; Citation stays as the
        // fallback for rows written before it existed.
        link:
        publicLink(page.properties["URL"]?.url ?? "") ||
        publicLink(page.properties.Citation?.rich_text?.[0]?.plain_text ?? ""),
        tags: page.properties.Tags?.multi_select?.map((t: any) => t.name) ?? [],
        image: publicImage(page.properties.Image?.url ?? ""),
        date: page.properties.Date?.date?.start ?? "",
        subGroup: page.properties["Sub Group"]?.status?.name ?? "",
        type: page.properties["Project Type"]?.select?.name ?? "",
    }));
    }

    /**
     * The published list: every row that passes the gate, minus the ones a
     * hand-written page has replaced.
     *
     * Dropped here rather than in the component that draws the cards, so that
     * getProjectBySlug and isPublishableId drop them too. Filtering only the
     * list left every superseded row still reachable at its own URL, which is
     * the same duplicate one click further in.
     */
    export async function getProjects(): Promise<NotionProject[]> {
    return (await getPublishableRows()).filter((p: NotionProject) => {
        if (!(p.slug in SUPERSEDED)) return true;
        console.warn(`Superseded "${p.title}": ${SUPERSEDED[p.slug]} is the page for this`);
        return false;
    });
    }

    /**
     * A project page has two audiences. The story — what the problem was, what
     * was decided, what it looked like — is the part worth publishing. The
     * technical half is notes to self: schemas, config, setup steps, the
     * occasional credential typed in while thinking out loud. That half was
     * being published too, in full.
     *
     * So a heading splits them. Everything under a Technical heading stays in
     * Notion. The section ends at the next heading of the same or higher level,
     * so Story / Technical / Story works as you would expect.
     */
    const TECHNICAL =
    /^\s*[^\p{L}\p{N}]*\s*(technical|technicality|teknis|backend|implementation|implementasi|setup|environment\s*variabl|env\s*var|config|konfigurasi|credential)/iu;

    const HEADING_LEVEL: Record<string, number> = {
    heading_1: 1,
    heading_2: 2,
    heading_3: 3,
    };

    /**
     * Things that must never reach a public page even when someone put them on
     * the story side by accident — which is exactly how a tracker password
     * ended up live. The heading split is the rule; this is the net under it.
     *
     * Deliberately narrow: it matches names that say credential and prefixes
     * that only ever belong to real tokens, so ordinary prose and code (DAX
     * assignments like `KALENDER =`) pass straight through.
     */
    const SECRETS: RegExp[] = [
    // NOTION_API_KEY=..., DARKROOM_SECRET=..., NOTION_TOKEN=...
    /\b[A-Z][A-Z0-9_]*(KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|AUTH|PRIVATE|DSN|DATABASE_ID|API)[A-Z0-9_]*\s*[:=]/,
    // Vendor prefixes that are never anything but a live credential.
    /\b(ntn_|secret_|sk-|ghp_|gho_|github_pat_|AKIA|xox[baprs]-)[A-Za-z0-9_-]{6,}/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    // Absolute paths off someone's own machine. A notebook written in place
    // keeps them — "/Users/<name>/Documents/..." — and the username is usually
    // the author's real name. Not a credential, but not the site's to publish,
    // and it tells a reader the layout of a private disk.
    /(?:^|[\s"'`(])(?:\/Users\/|\/home\/|[A-Za-z]:\\+Users\\+)[A-Za-z0-9._-]+[\/\\]/,
    /\bBearer\s+[A-Za-z0-9._-]{12,}/,
    // "input password 123" — Notion strips the backticks, so the value has to
    // be matched on its shape. A nearby token containing a digit, or anything
    // introduced by a colon or equals. Naming a password is not leaking one,
    // so "berbagi satu password" has to pass; "password 123" must not.
    /\b(password|passcode|passwd|sandi)\b[^.\n]{0,20}\b(?=[A-Za-z!@#$%^&*_-]*\d)[A-Za-z0-9!@#$%^&*_-]{3,40}\b/i,
    /\b(password|passcode|passwd|sandi)\b\s*[:=]\s*\S{3,}/i,
    ];

    /**
     * The handle rule applies to prose too, not just image URLs. A project page
     * links its own repo, and one of them writes the personal account into a
     * sentence — text no image allowlist would ever see.
     *
     * Same shape as IMAGE_HOSTS: name the account whose repos may be linked,
     * and every other owner is withheld. Allowlisting what is public means
     * never writing down what is private, so the handle stays out of this file
     * and out of the source map built from it. A third-party repo mentioned in
     * a story is caught too — widen this list rather than loosening the rule.
     */
    const REPO_OWNERS = ["SurfingWhale"];

    const FOREIGN_REPO = new RegExp(
    `(?:github\\.com/(?!(?:${REPO_OWNERS.join("|")})\\b)[A-Za-z0-9_.-]+` +
        `|\\b(?!(?:${REPO_OWNERS.join("|")})\\b)[A-Za-z0-9_-]+\\.github\\.io)`,
    "i"
    );

    const carriesSecret = (b: NotionBlock) => {
    const text = `${b.text ?? ""} ${b.caption ?? ""} ${b.url ?? ""}`;
    return FOREIGN_REPO.test(text) || SECRETS.some((re) => re.test(text));
    };

    export interface PageContent {
    blocks: NotionBlock[];
    /** How many blocks were held back, so the page can say so rather than
        just looking short. */
    withheld: number;
    }

    export function storyOnly(blocks: NotionBlock[]): PageContent {
    const out: NotionBlock[] = [];
    let holdingAt = 0;
    let withheld = 0;

    for (const b of blocks) {
        const level = HEADING_LEVEL[b.type] ?? 0;

        if (level) {
        // A heading at or above the held section's level ends it.
        if (holdingAt && level <= holdingAt) holdingAt = 0;
        if (!holdingAt && TECHNICAL.test(b.text ?? "")) {
            holdingAt = level;
            withheld++;
            continue;
        }
        }

        if (holdingAt || carriesSecret(b)) {
        withheld++;
        continue;
        }
        out.push(b);
    }

    return { blocks: out, withheld };
    }

    /**
     * The working notes behind a page that was written by hand.
     *
     * Six of the case studies here replaced a Notion row rather than being
     * generated from one, and that row is where the thinking stayed: the
     * problem statement, the data sources, the pipeline, the method. The page
     * is the finished argument; this is the workbench behind it.
     *
     * Every condition the published list applies applies here too, because it
     * is the same function — getPublishableRows. A superseded row is not a
     * cleared row; it is a row that happens not to be in the index, and
     * Visibility still decides. Then storyOnly runs, so the Technical half and
     * anything credential-shaped is dropped exactly as it is everywhere else.
     *
     * Returns null for: a path with no superseded row, a row that fails the
     * gate, no NOTION_API_KEY, Notion unreachable, or nothing left after the
     * split. The caller renders nothing at all in that case — the feature is
     * fail-closed by construction, so a page without it looks like a page that
     * never had it.
     */
    export async function getProjectNotes(
    path: string
    ): Promise<(PageContent & { title: string }) | null> {
    const slug = NOTES_FOR[path];
    if (!slug) return null;

    const row = (await getPublishableRows().catch(() => [])).find(
        (p) => p.slug === slug
    );
    if (!row) return null;

    const content = storyOnly(await getPageBlocks(row.id).catch(() => []));
    if (!content.blocks.length) return null;

    return { ...content, title: row.title };
    }

    export async function getPageBlocks(pageId: string): Promise<NotionBlock[]> {
    const res = await reach(
        `https://api.notion.com/v1/blocks/${pageId}/children?page_size=50`,
        {
        headers: {
            Authorization: `Bearer ${process.env.NOTION_API_KEY}`,
            "Notion-Version": "2022-06-28",
        },
        // One minute, not an hour. Visibility is a safety control, and a
        // safety control you cannot see take effect is one you cannot trust:
        // an hour of "I marked it Restricted, why is it still up?" is exactly
        // the wrong feeling to design in. A portfolio's read volume makes the
        // extra Notion calls free.
        next: { revalidate: 60 },
        }
    );
    if (!res || !res.ok) return [];
    const data = await res.json();

    return data.results.map((block: any): NotionBlock => {
        const type = block.type;

        // Extract plain text from rich_text array
        const extractText = (richText: any[]) =>
        richText?.map((t: any) => t.plain_text).join("") ?? "";

        switch (type) {
        case "paragraph":
            return { type: "paragraph", text: extractText(block.paragraph?.rich_text) };
        case "heading_1":
            return { type: "heading_1", text: extractText(block.heading_1?.rich_text) };
        case "heading_2":
            return { type: "heading_2", text: extractText(block.heading_2?.rich_text) };
        case "heading_3":
            return { type: "heading_3", text: extractText(block.heading_3?.rich_text) };
        case "bulleted_list_item":
            return { type: "bulleted_list_item", text: extractText(block.bulleted_list_item?.rich_text) };
        case "numbered_list_item":
            return { type: "numbered_list_item", text: extractText(block.numbered_list_item?.rich_text) };
        case "code":
            return {
            type: "code",
            text: extractText(block.code?.rich_text),
            language: block.code?.language ?? "plaintext",
            };
        case "image":
            return {
            type: "image",
            url: block.image?.file?.url ?? block.image?.external?.url ?? "",
            caption: extractText(block.image?.caption),
            };
        case "divider":
            return { type: "divider" };
        case "quote":
            return { type: "quote", text: extractText(block.quote?.rich_text) };
        default:
            return { type: "unsupported" };
        }
    }).filter((b: NotionBlock) => b.type !== "unsupported");
    }
/** Resolves a shareable slug back to the project it names. */
export async function getProjectBySlug(
  slug: string
): Promise<NotionProject | null> {
  const projects = await getProjects();
  return projects.find((p) => p.slug === slug) ?? null;
}

/**
 * The page ids the site is allowed to render. Anything asking for blocks has to
 * name an id on this list — without it, the blocks route was an open proxy to
 * every page the integration could read, restricted rows included.
 */
export async function isPublishableId(pageId: string): Promise<boolean> {
  const id = pageId.replace(/-/g, "");
  const projects = await getProjects();
  return projects.some((p) => p.id.replace(/-/g, "") === id);
}
