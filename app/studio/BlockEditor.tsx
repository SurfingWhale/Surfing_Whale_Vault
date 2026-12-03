// app/studio/BlockEditor.tsx
// One block per line of thought, the way Notion does it: type `## ` and the
// block becomes a heading, `> ` a quote, `- ` a bullet. Enter splits at the
// caret, Backspace at the start of a block joins it to the one above.
//
// No toolbar. The shortcuts do the work, and a select beside each block is
// there for anything they miss — a real <select>, so it is keyboard-reachable
// and announces itself without any ARIA of its own.
//
// Lifted out of Writer.tsx so that posts and projects are written in the same
// editor, not two that drift. What differs between them is passed in: which
// kinds of block are offered, and whether an image carries a caption. A post
// gets prose; a project also gets tables, live embeds and captions, because a
// case study's evidence is a table of figures or a map you can move.
"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { Block, BlockKind } from "@/app/lib/writing";
import { size } from "@/app/darkroom/downscale";
import { sendPhoto } from "@/app/darkroom/sendPhoto";
import { LibraryPicker, type LibraryPhoto } from "./LibraryPicker";
import { Button, Field, Plus, hintClass, inputClass, labelClass } from "@/app/studio/ui";

const KIND_LABEL: Record<BlockKind, string> = {
  paragraph: "Text",
  heading: "Heading",
  subheading: "Subheading",
  quote: "Quote",
  bullet: "Bulleted",
  number: "Numbered",
  code: "Code",
  divider: "Divider",
  image: "Image",
  table: "Table",
  embed: "Live embed",
};

// What a block looks like while it is being written — close enough to the
// published page that there is no surprise, without pretending to be it.
// Every size is 16px on a phone first: iOS zooms into any field set smaller.
const KIND_CLASS: Record<BlockKind, string> = {
  paragraph: "text-[16px] sm:text-[13px] leading-[1.8] text-fg",
  heading: "text-[16px] sm:text-[15px] leading-[1.6] font-medium tracking-[-0.02em] text-fg",
  subheading: "text-[16px] sm:text-[13px] leading-[1.8] font-medium text-fg",
  quote: "text-[16px] sm:text-[13px] leading-[1.8] text-fg-body italic border-l-2 border-border-strong pl-4",
  bullet: "text-[16px] sm:text-[13px] leading-[1.8] text-fg pl-5",
  number: "text-[16px] sm:text-[13px] leading-[1.8] text-fg pl-5",
  code: "font-mono text-[16px] sm:text-[11px] leading-[1.8] text-fg bg-bg-subtle rounded-md p-3",
  table: "font-mono text-[16px] sm:text-[11px] leading-[1.9] text-fg bg-bg-subtle rounded-md p-3 whitespace-pre",
  divider: "",
  image: "",
  embed: "",
};

/** Leading markers, checked longest-first so `### ` never matches `## `. */
const SHORTCUTS: [string, BlockKind][] = [
  ["### ", "subheading"],
  ["## ", "heading"],
  ["> ", "quote"],
  ["- ", "bullet"],
  ["* ", "bullet"],
  ["1. ", "number"],
  ["```", "code"],
  ["| ", "table"],
];

/** Kinds that live in a textarea, as opposed to a figure with its own fields. */
const typed = (k: BlockKind) => k !== "divider" && k !== "image" && k !== "embed";

export const emptyBody = (): Block[] => [{ kind: "paragraph", text: "" }];

export const POST_KINDS: BlockKind[] = [
  "paragraph", "heading", "subheading", "quote", "bullet", "number", "code", "divider",
];
export const PROJECT_KINDS: BlockKind[] = [...POST_KINDS, "table", "embed"];

export function countWords(blocks: Block[]): number {
  return blocks.reduce(
    (n, b) => n + (typed(b.kind) && b.kind !== "table" ? b.text.trim().split(/\s+/).filter(Boolean).length : 0),
    0
  );
}

export interface BlockEditorHandle {
  /** Put the caret in the first block that takes typing. */
  focus(): void;
}

export const BlockEditor = forwardRef<
  BlockEditorHandle,
  {
    blocks: Block[];
    setBlocks: React.Dispatch<React.SetStateAction<Block[]>>;
    /** What the block-type select offers. Images arrive through the buttons. */
    kinds: BlockKind[];
    /** Images get a caption under them on the page (projects). */
    captions?: boolean;
    /** ⌘/Ctrl + Enter. */
    onSave: () => void;
    onBusyImage?: (busy: boolean) => void;
    label?: string;
    placeholder?: string;
    extraHint?: ReactNode;
  }
>(function BlockEditor(
  { blocks, setBlocks, kinds, captions = false, onSave, onBusyImage, label = "Body", placeholder = "Start writing.", extraHint },
  ref
) {
  const [busyImage, setBusyImageState] = useState(false);
  const [imageNote, setImageNote] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const areas = useRef<(HTMLTextAreaElement | null)[]>([]);
  const wanted = useRef<{ index: number; caret: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const bodyLabel = useId();

  const setBusyImage = (b: boolean) => { setBusyImageState(b); onBusyImage?.(b); };
  useImperativeHandle(ref, () => ({ focus: () => areas.current.find(Boolean)?.focus() }), []);

  // Focus moves after the DOM has the new block, not before it.
  useEffect(() => {
    const want = wanted.current;
    if (!want) return;
    wanted.current = null;
    const el = areas.current[want.index];
    if (!el) return;
    el.focus();
    el.setSelectionRange(want.caret, want.caret);
  }, [blocks]);

  const grow = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(() => {
    areas.current.forEach(grow);
  }, [blocks]);

  const edit = (fn: (b: Block[]) => Block[]) => setBlocks((b) => fn([...b]));
  const patch = (i: number, p: Partial<Block>) => edit((b) => { b[i] = { ...b[i], ...p }; return b; });

  const onChange = (i: number, value: string) => {
    for (const [marker, kind] of SHORTCUTS) {
      if (value.startsWith(marker) && kinds.includes(kind) && blocks[i].kind === "paragraph") {
        // A table keeps its first pipe: "| Region | Courts" is already a row.
        const rest = kind === "table" ? value : value.slice(marker.length);
        wanted.current = { index: i, caret: rest.length };
        return edit((b) => { b[i] = { kind, text: rest }; return b; });
      }
    }
    if (value.trim() === "---" && kinds.includes("divider")) {
      wanted.current = { index: i + 1, caret: 0 };
      return edit((b) => {
        b.splice(i, 1, { kind: "divider", text: "" }, { kind: "paragraph", text: "" });
        return b;
      });
    }
    patch(i, { text: value });
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;

    // ⌘/Ctrl+Enter saves, wherever the caret is — checked first so a table or
    // code block, where a plain Enter is a new line, still has it.
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      return onSave();
    }

    // In a table or code block Enter is a new line inside it, not a new block:
    // a table is its rows. Shift+Enter anywhere does the same. Enter on an
    // empty last line leaves the block — so pressing it twice at the end
    // gets out, the way it does in a list in most editors.
    const multiline = blocks[i].kind === "table" || blocks[i].kind === "code";
    if (multiline && e.key === "Enter" && !e.shiftKey && el.selectionStart === el.value.length && el.value.endsWith("\n")) {
      e.preventDefault();
      wanted.current = { index: i + 1, caret: 0 };
      return edit((b) => {
        b[i] = { ...b[i], text: el.value.replace(/\n+$/, "") };
        b.splice(i + 1, 0, { kind: "paragraph", text: "" });
        return b;
      });
    }
    if (e.key === "Enter" && !e.shiftKey && !multiline) {
      e.preventDefault();
      const caret = el.selectionStart;
      const before = el.value.slice(0, caret);
      const after = el.value.slice(caret);
      // A list carries on as a list; everything else drops back to prose.
      const next: BlockKind =
        blocks[i].kind === "bullet" || blocks[i].kind === "number" ? blocks[i].kind : "paragraph";
      wanted.current = { index: i + 1, caret: 0 };
      return edit((b) => {
        b[i] = { ...b[i], text: before };
        b.splice(i + 1, 0, { kind: next, text: after });
        return b;
      });
    }

    if (e.key === "Backspace" && el.selectionStart === 0 && el.selectionEnd === 0) {
      if (i === 0) {
        // Not a merge — just take a styled block back to plain text.
        if (blocks[0].kind !== "paragraph") {
          e.preventDefault();
          return patch(0, { kind: "paragraph" });
        }
        return;
      }
      const prev = blocks[i - 1];
      if (!typed(prev.kind)) {
        e.preventDefault();
        wanted.current = { index: i - 1, caret: 0 };
        return edit((b) => { b.splice(i - 1, 1); return b; });
      }
      e.preventDefault();
      wanted.current = { index: i - 1, caret: prev.text.length };
      return edit((b) => {
        b[i - 1] = { ...prev, text: prev.text + b[i].text };
        b.splice(i, 1);
        return b;
      });
    }
  };

  const setKind = (i: number, kind: BlockKind) =>
    patch(i, kind === "embed" ? { kind, text: blocks[i].text, url: "" } : { kind });

  const removeBlock = (i: number) =>
    edit((b) => (b.length === 1 ? emptyBody() : b.filter((_, k) => k !== i)));

  const addImage = async (files: FileList) => {
    const file = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (!file) return;
    setBusyImage(true);
    setImageNote(null);
    try {
      const shot = await sendPhoto(file);
      edit((b) => [
        ...b,
        { kind: "image", text: "", url: shot.url, width: shot.width, height: shot.height },
        { kind: "paragraph", text: "" },
      ]);
      setImageNote(`Photo added, compressed from ${size(shot.before)} to ${size(shot.after)}.`);
    } catch (err) {
      setImageNote(err instanceof Error ? err.message : "Unable to add that photo.");
    }
    setBusyImage(false);
  };

  const fromLibrary = ([photo]: LibraryPhoto[]) => {
    if (!photo) return;
    edit((b) => [
      ...b,
      { kind: "image", text: "", url: photo.url, width: photo.width, height: photo.height },
      { kind: "paragraph", text: "" },
    ]);
    setImageNote("Photo added from the library.");
  };

  const words = countWords(blocks);
  const offered = (k: BlockKind) => kinds.includes(k);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-2">
        <span id={bodyLabel} className={labelClass}>{label}</span>
        <span className={hintClass}>
          <span className="font-mono">##</span> section · <span className="font-mono">&gt;</span> quote ·{" "}
          <span className="font-mono">-</span> list · <span className="font-mono">---</span> divider
          {offered("table") && <> · <span className="font-mono">|</span> table</>}
          {extraHint}
        </span>
      </div>
      <div
        role="group"
        aria-labelledby={bodyLabel}
        className="rounded-lg border border-border bg-bg px-3 py-3 min-h-[240px] space-y-1 focus-within:border-fg transition-colors duration-200"
      >
        {blocks.map((block, i) => (
          <div key={i} className="group grid sm:grid-cols-[minmax(0,1fr)_auto] gap-x-3 items-start">
            {block.kind === "divider" ? (
              <hr className="border-0 border-t border-border my-4" />
            ) : block.kind === "image" ? (
              <figure className="m-0 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={block.url} alt="" width={block.width} height={block.height}
                  className="w-full h-auto block max-h-[360px] object-contain object-left rounded-md border border-border bg-bg-muted" />
                <Field label="Alt text" hint="Read aloud in its place" className="mt-2">
                  <input value={block.text} onChange={(e) => patch(i, { text: e.target.value })}
                    placeholder="Describe the photograph" className={inputClass} />
                </Field>
                {captions && (
                  <Field label="Caption" hint="What it shows — and what it does not" className="mt-2">
                    <input value={block.caption ?? ""} onChange={(e) => patch(i, { caption: e.target.value })}
                      className={inputClass} />
                  </Field>
                )}
              </figure>
            ) : block.kind === "embed" ? (
              <figure className="m-0 py-2 space-y-2 rounded-md border border-dashed border-border-strong p-3">
                <Field label="Live page" hint="A map, a dashboard — https only">
                  <input value={block.url ?? ""} onChange={(e) => patch(i, { url: e.target.value.trim() })}
                    placeholder="https://…" inputMode="url" className={`${inputClass} font-mono`} />
                </Field>
                <Field label="Title" hint="Read aloud for the frame">
                  <input value={block.text} onChange={(e) => patch(i, { text: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Caption" hint="What a reader is looking at">
                  <input value={block.caption ?? ""} onChange={(e) => patch(i, { caption: e.target.value })} className={inputClass} />
                </Field>
              </figure>
            ) : (
              <div className="relative">
                {block.kind === "bullet" && (
                  <span aria-hidden="true" className="absolute left-1 top-0 text-[16px] sm:text-[13px] leading-[1.8] text-fg-muted">•</span>
                )}
                {block.kind === "number" && (
                  <span aria-hidden="true" className="absolute left-0 top-0 text-[16px] sm:text-[13px] leading-[1.8] text-fg-muted tabular-nums">
                    {blocks.slice(0, i + 1).filter((b) => b.kind === "number").length}.
                  </span>
                )}
                <textarea
                  ref={(el) => { areas.current[i] = el; }}
                  rows={1}
                  value={block.text}
                  onChange={(e) => { onChange(i, e.target.value); grow(e.currentTarget); }}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  placeholder={
                    i === 0 ? placeholder
                    : block.kind === "table" ? "Region | Courts | Population\nPondok Aren | 14 | 180,000"
                    : ""
                  }
                  spellCheck={block.kind !== "table" && block.kind !== "code"}
                  aria-label={`${KIND_LABEL[block.kind]} block ${i + 1}`}
                  className={`block w-full bg-transparent border-0 rounded-none p-0 resize-none overflow-hidden focus:outline-none placeholder:text-fg-muted ${KIND_CLASS[block.kind]}`}
                />
                {block.kind === "table" && (
                  <p className={`${hintClass} mt-1`}>One row per line, cells split by <span className="font-mono">|</span>. The first line is the header. Enter twice at the end to leave the table.</p>
                )}
              </div>
            )}

            {/* Beside the block on a wide screen, shown on hover or focus.
                On a phone there is no hover and no room beside it, so the
                controls open under whichever block has the caret. */}
            <div className="hidden group-focus-within:flex sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 items-center gap-2 pt-1 pb-2 sm:pb-0 sm:pt-0.5 transition-opacity duration-200">
              <label className="sr-only" htmlFor={`kind-${bodyLabel}-${i}`}>Block type</label>
              <select
                id={`kind-${bodyLabel}-${i}`}
                value={block.kind}
                onChange={(e) => setKind(i, e.target.value as BlockKind)}
                className="h-8 sm:h-7 bg-bg text-[16px] sm:text-[11px] text-fg-body border border-border rounded-md px-2 hover:border-border-strong"
              >
                {(Object.keys(KIND_LABEL) as BlockKind[])
                  .filter((k) => (k === "image" ? block.kind === "image" : offered(k) || k === block.kind))
                  .map((k) => (
                    <option key={k} value={k}>{KIND_LABEL[k]}</option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => removeBlock(i)}
                aria-label={`Remove block ${i + 1}`}
                className="grid place-items-center w-8 h-8 sm:w-7 sm:h-7 rounded-md text-fg-muted hover:text-fg hover:bg-bg-muted transition-colors duration-200"
              >
                <svg viewBox="0 0 14 14" className="w-3 h-3 stroke-current stroke-[1.5] [stroke-linecap:round]" fill="none" aria-hidden="true">
                  <path d="M3 3l8 8M11 3l-8 8" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
        <Button onClick={() => fileInput.current?.click()} disabled={busyImage}>
          <Plus />
          {busyImage ? "Adding photo…" : "Add a photo"}
        </Button>
        <input ref={fileInput} type="file" accept="image/*" hidden
          onChange={(e) => { if (e.target.files) addImage(e.target.files); e.target.value = ""; }} />
        <Button onClick={() => setPicking(true)}>From library</Button>
        <LibraryPicker open={picking} multiple={false} onPick={fromLibrary} onClose={() => setPicking(false)} />
        <span className="text-[11px] leading-[1.6] text-fg-muted tabular-nums">
          {words} word{words === 1 ? "" : "s"}
        </span>
        <span role="status" className="text-[11px] leading-[1.6] text-fg-body">{imageNote}</span>
      </div>
    </div>
  );
});
