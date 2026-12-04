// app/components/ProjectBody.tsx
// A studio-written case study's body, laid out the way the hand-written ones
// are: anything before the first heading runs as an opening, and every
// heading starts a numbered section with its number and title in the rail.
//
// The blocks arrive already scrubbed (publicBlocks in app/lib/projects.ts).
// This file only decides how they look.
import type { Block } from "@/app/lib/writing";
import { EmbedFrame } from "@/app/components/EmbedFrame";
import { ReadBlock, ReadSection } from "@/app/components/Read";
import { InkText } from "@/app/components/InkText";
import { ProjectGallery } from "@/app/components/ProjectGallery";

type Run = Block | { list: "bullet" | "number"; items: Block[] };

/** Runs of bullets or numbers become one list, so a screen reader hears one. */
function group(blocks: Block[]): Run[] {
  const out: Run[] = [];
  for (const block of blocks) {
    if (block.kind === "bullet" || block.kind === "number") {
      const last = out[out.length - 1];
      if (last && "list" in last && last.list === block.kind) {
        last.items.push(block);
        continue;
      }
      out.push({ list: block.kind, items: [block] });
      continue;
    }
    out.push(block);
  }
  return out;
}

/** "| a | b |" or "a | b" → ["a", "b"]. A divider row (|---|---|) is skipped. */
function parseTable(text: string): { head: string[]; rows: string[][] } | null {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(l));
  if (lines.length === 0) return null;
  const cells = (l: string) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const [head, ...rows] = lines.map(cells);
  const width = head.length;
  return { head, rows: rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")) };
}

/** A column of figures is right-aligned, so the digits line up. */
const NUMBER = /^[−\-+]?[\d.,]+\s?(%|k|m|bn|jt|rb)?$|^(Rp|\$|€)\s?[\d.,]+/i;

function Table({ text, caption }: { text: string; caption?: string }) {
  const t = parseTable(text);
  if (!t) return null;
  const right = t.head.map((_, i) => t.rows.length > 0 && t.rows.every((r) => !r[i] || NUMBER.test(r[i])));
  return (
    <figure className="my-6">
      <div className="case-table" tabIndex={0} role="region" aria-label={caption || t.head.join(", ")}>
        <table>
          <thead>
            <tr>
              {t.head.map((h, i) => (
                <th key={i} scope="col" className={right[i] ? "text-right" : "text-left"}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r, k) => (
              <tr key={k}>
                {r.map((c, i) => (
                  <td key={i} className={right[i] ? "text-right tabular-nums" : "text-left"}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption && <figcaption className="text-[11px] leading-[1.7] text-fg-muted mt-2">{caption}</figcaption>}
    </figure>
  );
}

function Piece({ run }: { run: Run }) {
  if ("list" in run) {
    const Tag = run.list === "bullet" ? "ul" : "ol";
    return (
      <Tag className={`${run.list === "bullet" ? "list-disc" : "list-decimal"} pl-5 space-y-1.5 my-4 marker:text-fg-muted`}>
        {run.items.map((b, i) => <li key={i}>{b.text}</li>)}
      </Tag>
    );
  }
  const block = run;
  switch (block.kind) {
    case "subheading":
      return <h3 className="font-medium text-fg mt-8 mb-2">{block.text}</h3>;
    case "quote":
      return (
        <blockquote className="border-l-2 border-border-strong pl-5 my-6 not-italic">
          <InkText as="span" text={block.text} />
        </blockquote>
      );
    case "code":
      return (
        <pre className="my-6 p-4 rounded-lg bg-bg-subtle border border-border overflow-x-auto">
          <code className="font-mono text-[11px] leading-[1.8] text-fg whitespace-pre">{block.text}</code>
        </pre>
      );
    case "divider":
      return <hr className="border-0 border-t border-border my-10" />;
    case "table":
      return <Table text={block.text} caption={block.caption} />;
    case "embed":
      return (
        <EmbedFrame
          src={block.url}
          title={block.text || block.caption || "Live embed"}
          caption={block.caption || block.text || "Live — drag and zoom inside the frame."}
        />
      );
    case "image":
      return (
        <figure className="my-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.url}
            alt={block.text}
            width={block.width}
            height={block.height}
            loading="lazy"
            className="w-full h-auto block rounded-md border border-border bg-bg-muted"
          />
          {block.caption && (
            <figcaption className="text-[11px] leading-[1.7] text-fg-muted mt-2">{block.caption}</figcaption>
          )}
        </figure>
      );
    case "heading":
      // Only reached for a heading inside the opening, which cannot happen —
      // split() makes every heading a section. Kept so the switch is total.
      return <h2 className="read-title mt-10 mb-3">{block.text}</h2>;
    default:
      return <InkText text={block.text} />;
  }
}

/**
 * A piece of the page. A section is the numbered reading column. A statement
 * and a gallery break out of it, edge to edge — the two moments the ark
 * reference (byblessing.com) spends the whole width on: one line said large,
 * and the work itself laid out to be looked through.
 */
export type Part =
  | { kind: "section"; title?: string; blocks: Block[] }
  | { kind: "statement"; text: string }
  | { kind: "gallery"; images: Block[] };

/**
 * The opening (no title), then one section per heading. A `> ` quote becomes
 * a statement band, and two or more images in a row become a gallery; the
 * writing after either carries on in the same section's column.
 */
export function split(blocks: Block[]): Part[] {
  const parts: Part[] = [{ kind: "section", blocks: [] }];
  const current = () => {
    const last = parts[parts.length - 1];
    if (last.kind === "section") return last;
    const next: Part = { kind: "section", blocks: [] };
    parts.push(next);
    return next;
  };
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind === "heading") { parts.push({ kind: "section", title: b.text, blocks: [] }); continue; }
    if (b.kind === "quote") { parts.push({ kind: "statement", text: b.text }); continue; }
    if (b.kind === "image") {
      let j = i;
      while (j < blocks.length && blocks[j].kind === "image") j++;
      if (j - i >= 2) {
        parts.push({ kind: "gallery", images: blocks.slice(i, j) });
        i = j - 1;
        continue;
      }
    }
    current().blocks.push(b);
  }
  return parts.filter((p) => p.kind !== "section" || p.title || p.blocks.length > 0);
}

/**
 * One line said large, on the dark of the index stage. Two sentences split
 * across two lines, the second in the stage's accent — "Made by hand. / Made
 * to keep." One sentence stays one colour.
 */
function Statement({ text }: { text: string }) {
  const m = text.match(/^(.+?[.!?])\s+(.+)$/);
  return (
    <section className="statement-band my-16 bg-[#101418] text-white">
      <div className="frame py-24 sm:py-32 text-center">
        <p className="mx-auto max-w-[18ch] text-[34px] sm:text-[56px] min-[66rem]:text-[80px] font-medium tracking-[-0.045em] leading-[1.02] text-balance">
          {m ? (
            <>
              <span className="block">{m[1]}</span>
              <span className="block text-[var(--stage-accent)]">{m[2]}</span>
            </>
          ) : (
            text
          )}
        </p>
      </div>
    </section>
  );
}

export function ProjectBody({ parts }: { parts: Part[] }) {
  let n = 0;
  return (
    <>
      {parts.map((part, i) => {
        if (part.kind === "statement") return <Statement key={i} text={part.text} />;
        if (part.kind === "gallery") return <ProjectGallery key={i} images={part.images} />;
        const body = group(part.blocks).map((run, k) => <Piece key={k} run={run} />);
        if (!part.title) {
          return (
            <ReadBlock key={i} text className="mb-6 [&_p]:mb-5">
              {body}
            </ReadBlock>
          );
        }
        n += 1;
        return (
          <ReadSection key={i} number={String(n).padStart(2, "0")} title={part.title}>
            {body}
          </ReadSection>
        );
      })}
    </>
  );
}
