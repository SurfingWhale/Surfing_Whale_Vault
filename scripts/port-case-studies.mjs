// Run: node scripts/port-case-studies.mjs [port]   (default 3477, a running build)
// Writes supabase/seed-projects.sql.
//
// Turns the hand-written case studies into project rows he can edit in
// /studio → Projects. They were JSX in app/work/*/page.tsx: the words could
// only be changed by editing code, and the words were mine, not his.
//
// Read from the RENDERED page rather than parsed out of the source, so what
// lands in the studio is what a visitor actually reads — headings, prose,
// lists, tables, figures with their captions, live embeds. What does not
// survive: inline links (kept as text), and the figures drawn in code (bar
// rankings, the SalesPal reel, the executive summary layout). Those stay on
// the hand-written page, which is why every ported row opens that page
// (`href`) until he clears it.
//
// The SQL inserts with `on conflict (slug) do nothing`, so running it twice,
// or after he has started editing, never overwrites his words.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.argv[2] || '3477';

// The shelf's fallback list carries each card's track, order and pictures.
const OUT = mkdtempSync(join(tmpdir(), 'sw-port-'));
try {
  execFileSync('npx', ['tsc', 'app/lib/shelf.ts', '--outDir', OUT, '--module', 'commonjs', '--target', 'es2022',
    '--moduleResolution', 'node', '--skipLibCheck', '--esModuleInterop'], { cwd: ROOT, stdio: 'pipe' });
} catch { /* type complaints only */ }
if (!existsSync(join(OUT, 'shelf.js'))) { console.error('could not compile shelf.ts'); process.exit(2); }
writeFileSync(join(OUT, 'package.json'), '{"type":"commonjs"}');
process.env.NODE_PATH = join(ROOT, 'node_modules');
(await import('node:module')).Module._initPaths();
const { FALLBACK } = createRequire(import.meta.url)(join(OUT, 'shelf.js'));

const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('sw-visitor-card', String(Date.now())); } catch {} });

const rows = [];
for (const [i, card] of FALLBACK.entries()) {
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${PORT}${card.href}`, { waitUntil: 'networkidle' });
  // Open "how it was made" so its rows are in the DOM to be read.
  await p.locator('article header button[aria-expanded="false"]').first().click().catch(() => {});
  await p.waitForTimeout(300);

  const page = await p.evaluate(() => {
    const t = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const article = document.querySelector('article');
    const header = article.querySelector('header');
    const h1 = header?.querySelector('h1');
    const ps = header ? [...header.querySelectorAll('p')] : [];
    const kicker = ps.find((x) => getComputedStyle(x).textTransform === 'uppercase');
    const claim = ps.find((x) => x !== kicker && t(x).length > 40);
    const facts = header ? [...header.querySelectorAll('ul li')].map(t).filter(Boolean) : [];
    const made = header
      ? [...header.querySelectorAll('dl dt')].map((dt) => ({ label: t(dt), value: t(dt.nextElementSibling) }))
      : [];

    const site = (src) => {
      try { const u = new URL(src, location.href); return u.origin === location.origin ? u.pathname : ''; } catch { return ''; }
    };
    const blocks = [];
    const walk = (el) => {
      for (const c of el.children) {
        const tag = c.tagName;
        if (c.closest('nav, [data-share], .share-row')) continue;
        if (tag === 'P') { const x = t(c); if (x) blocks.push({ kind: 'paragraph', text: x }); }
        else if (tag === 'H3' || tag === 'H4') blocks.push({ kind: 'subheading', text: t(c) });
        else if (tag === 'H2') blocks.push({ kind: 'heading', text: t(c) });
        else if (tag === 'BLOCKQUOTE') blocks.push({ kind: 'quote', text: t(c) });
        else if (tag === 'PRE') blocks.push({ kind: 'code', text: c.textContent.trim() });
        else if (tag === 'UL' || tag === 'OL') {
          for (const li of c.children) if (t(li)) blocks.push({ kind: tag === 'UL' ? 'bullet' : 'number', text: t(li) });
        } else if (tag === 'TABLE') {
          const lines = [...c.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => t(td).replace(/\|/g, '/')).join(' | '));
          if (lines.length) blocks.push({ kind: 'table', text: lines.join('\n') });
        } else if (tag === 'FIGURE' || tag === 'IMG' || tag === 'IFRAME') {
          const frame = tag === 'IFRAME' ? c : c.querySelector('iframe');
          const img = tag === 'IMG' ? c : c.querySelector('img');
          const caption = t(c.querySelector?.('figcaption'));
          if (frame && frame.getAttribute('src')) {
            const src = frame.getAttribute('src');
            blocks.push({ kind: 'embed', url: src.startsWith('/') ? src : src, text: frame.title || '', ...(caption ? { caption } : {}) });
          } else if (img && site(img.currentSrc || img.src)) {
            blocks.push({
              kind: 'image', url: site(img.getAttribute('src') || img.src), text: img.alt || '',
              width: img.naturalWidth || 1200, height: img.naturalHeight || 800, ...(caption ? { caption } : {}),
            });
          } else if (caption) blocks.push({ kind: 'paragraph', text: caption });
        } else if (tag === 'HEADER' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BUTTON') continue;
        else walk(c);
      }
    };
    // Everything in the article after the header, in order: the opening,
    // then each numbered section as a heading followed by its body.
    for (const part of article.children) {
      if (part.querySelector('header')) {
        // The header's own block: anything after the header element itself.
        const hdr = part.querySelector('header');
        let n = hdr.nextElementSibling;
        while (n) { walk({ children: [n] }); n = n.nextElementSibling; }
        continue;
      }
      if (part.classList.contains('read-section')) {
        blocks.push({ kind: 'heading', text: t(part.querySelector('.read-title')) });
        const body = part.querySelector('.read-body');
        if (body) walk(body);
        continue;
      }
      walk(part);
    }
    return {
      title: t(h1), kicker: t(kicker), claim: t(claim), facts, made,
      blocks: blocks.filter((x) => x.kind === 'divider' || x.kind === 'image' || x.kind === 'embed' || x.text),
    };
  });
  await p.close();

  const slug = card.href.split('/').pop();
  const words = page.blocks.filter((x) => !['image', 'embed', 'table', 'divider'].includes(x.kind))
    .reduce((n, x) => n + x.text.split(/\s+/).filter(Boolean).length, 0);
  console.log(`${slug.padEnd(18)} ${String(page.blocks.length).padStart(3)} blocks, ${String(words).padStart(5)} words  ${page.title.slice(0, 50)}`);
  rows.push({
    slug, title: card.title || page.title, short: card.short ?? '', kicker: page.kicker, claim: page.claim,
    method: card.method, track: card.track, featured: card.featured, sort: i * 10, href: card.href,
    facts: page.facts, made: page.made,
    sheets: card.sheets, mark: card.mark ?? '', backdrop: card.backdrop ?? '',
    cover: card.sheets[0]?.src ?? card.backdrop ?? '', date: `20${card.year}-01-01`, published: true, words,
    blocks: page.blocks,
  });
}
await b.close();

// CraftLeadTree: a shelf slot and nothing else. The words are his to write.
rows.push({
  slug: 'craftleadtree', title: 'CraftLeadTree', short: 'CraftLeadTree', kicker: '', claim: '', method: '',
  track: 'apps', featured: false, sort: 5, href: '', facts: [], made: [], sheets: [], mark: '', backdrop: '',
  cover: '', date: '2026-12-01', published: false, words: 0, blocks: [],
});

// Dollar-quoted so nothing in the prose can end a string early.
const q = (v) => `$sw$${v}$sw$`;
const j = (v) => `${q(JSON.stringify(v))}::jsonb`;
const cols = ['slug', 'title', 'short', 'kicker', 'claim', 'method', 'track', 'featured', 'sort', 'href',
  'facts', 'made', 'sheets', 'mark', 'backdrop', 'cover', 'date', 'published', 'words', 'blocks'];
const val = (r, c) => {
  const v = r[c];
  if (['facts', 'made', 'sheets', 'blocks'].includes(c)) return j(v);
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (c === 'date') return `${q(v)}::date`;
  return q(v);
};
const sql = `-- supabase/seed-projects.sql
-- Generated by scripts/port-case-studies.mjs from the rendered case studies.
-- Run once in Supabase → SQL Editor, after supabase/surfing-whale.sql.
-- Safe to run again: a slug that already exists is left exactly as it is.

insert into public.surfingwhale_projects (${cols.join(', ')}) values
${rows.map((r) => `  (${cols.map((c) => val(r, c)).join(', ')})`).join(',\n')}
on conflict (slug) do nothing;
`;
if (process.env.PORT_DUMP) writeFileSync(process.env.PORT_DUMP, JSON.stringify(rows, null, 1));
writeFileSync(join(ROOT, 'supabase/seed-projects.sql'), sql);
console.log(`\nwrote supabase/seed-projects.sql — ${rows.length} rows`);
