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

export interface Part {
  title?: string;
  blocks: Block[];
}

/** The opening (no title), then one part per heading. */
export function split(blocks: Block[]): Part[] {
  const parts: Part[] = [{ blocks: [] }];
  for (const b of blocks) {
    if (b.kind === "heading") parts.push({ title: b.text, blocks: [] });
    else parts[parts.length - 1].blocks.push(b);
  }
  return parts.filter((p, i) => i > 0 || p.blocks.length > 0);
}

export function ProjectBody({ parts }: { parts: Part[] }) {
  let n = 0;
  return (
    <>
      {parts.map((part, i) => {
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
