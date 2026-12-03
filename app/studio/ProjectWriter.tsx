// app/studio/ProjectWriter.tsx
// The projects room: a case study, written here and published to
// /work/p/<slug> and the home page directory. It used to be a Notion row.
//
// The form is the page, top to bottom. The header fields are the case-study
// header every hand-written study opens with (CaseHeader): the kicker, the
// title, the facts line, the claim, and what it was made from. Then the body,
// in the same block editor as a post, plus the two things a data study needs
// that a post does not: tables and live embeds. Each `##` heading in the body
// becomes a numbered section, as on the written-up pages.
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Block } from "@/app/lib/writing";
import type { MadeRow, ProjectMeta, Sheet, Track } from "@/app/lib/projects";
import { AssetPicker } from "./AssetPicker";
import { BlockEditor, PROJECT_KINDS, countWords, emptyBody, type BlockEditorHandle } from "./BlockEditor";
import {
  ActionBar,
  Button,
  Field,
  ItemList,
  Plus,
  RoomHeader,
  TwoPane,
  hintClass,
  inputClass,
  labelClass,
  textareaClass,
  type Busy,
  type Item,
  type Message,
} from "@/app/studio/ui";

// Kept here rather than imported from app/lib/projects, which is server code.
const TRACK_OPTIONS: { value: Track; label: string }[] = [
  { value: "data", label: "Data analysis" },
  { value: "apps", label: "Apps — products, tools, vibecoding" },
  { value: "early", label: "Early work" },
];

const today = () => new Date().toISOString().slice(0, 10);

interface Head {
  title: string;
  short: string;
  kicker: string;
  claim: string;
  method: string;
  track: Track;
  featured: boolean;
  sort: number;
  href: string;
  sheets: Sheet[];
  mark: string;
  backdrop: string;
  facts: string;
  made: MadeRow[];
  link: string;
  date: string;
}

const blankHead = (): Head => ({
  title: "", short: "", kicker: "", claim: "", method: "",
  track: "data", featured: false, sort: 0, href: "", sheets: [], mark: "", backdrop: "",
  facts: "", made: [{ label: "Data", value: "" }, { label: "Tools", value: "" }],
  link: "", date: today(),
});

const snap = (h: Head, blocks: Block[]) => JSON.stringify([h, blocks]);
const factsOf = (s: string) => s.split("\n").map((f) => f.trim()).filter(Boolean);

export function ProjectWriter() {
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [id, setId] = useState<string | undefined>();
  const [slug, setSlug] = useState("");
  const [head, setHead] = useState<Head>(blankHead);
  const [published, setPublished] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>(emptyBody);
  const [savedAs, setSavedAs] = useState(() => snap(blankHead(), emptyBody()));
  const [savedHere, setSavedHere] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [busyImage, setBusyImage] = useState(false);
  const [editorKey, setEditorKey] = useState(0);

  const editor = useRef<BlockEditorHandle>(null);
  const titleInput = useRef<HTMLInputElement>(null);

  const dirty = snap(head, blocks) !== savedAs;
  const set = <K extends keyof Head>(k: K, v: Head[K]) => setHead((h) => ({ ...h, [k]: v }));

  const refresh = useCallback(() => {
    fetch("/api/studio/project")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
        setProjects(d.projects ?? []);
        setListError(null);
      })
      .catch((err) => {
        setProjects([]);
        setListError(`Unable to load your projects. ${err instanceof Error ? err.message : ""}`.trim());
      });
  }, []);
  useEffect(refresh, [refresh]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const load = (h: Head, b: Block[], meta: { id?: string; slug?: string; published: boolean }) => {
    setId(meta.id);
    setSlug(meta.slug ?? "");
    setPublished(meta.published);
    setHead(h);
    setBlocks(b);
    setSavedAs(snap(h, b));
    setSavedHere(false);
    setMessage(null);
    setEditorKey((k) => k + 1);
  };

  const leave = () =>
    !dirty || window.confirm("Leave this project without saving? The changes since your last save will be lost.");

  const blank = () => {
    if (!leave()) return;
    load(blankHead(), emptyBody(), { published: false });
    titleInput.current?.focus();
  };

  const open = async (item: Item) => {
    if (item.id === id || !leave()) return;
    const res = await fetch(`/api/studio/project?slug=${encodeURIComponent(item.slug)}`).catch(() => null);
    if (!res?.ok) return setMessage({ tone: "error", text: "Unable to open that one. Try again in a moment." });
    const { project: p } = await res.json();
    load(
      {
        title: p.title, short: p.short, kicker: p.kicker, claim: p.claim, method: p.method,
        track: p.track ?? "data", featured: Boolean(p.featured), sort: p.sort ?? 0, href: p.href ?? "",
        sheets: p.sheets ?? [], mark: p.mark ?? "", backdrop: p.backdrop ?? "",
        facts: (p.facts ?? []).join("\n"),
        made: p.made?.length ? p.made : blankHead().made,
        link: p.link, date: p.date || today(),
      },
      p.blocks?.length ? p.blocks : emptyBody(),
      { id: p.id, slug: p.slug, published: p.published }
    );
  };

  const words = countWords(blocks);
  const hasContent = words > 0 || blocks.some((b) => b.kind === "image" || b.kind === "embed" || b.kind === "table");

  const save = async (publish: boolean) => {
    if (busy) return;
    if (!head.title.trim()) {
      setMessage({ tone: "error", text: "Add a title first." });
      titleInput.current?.focus();
      return;
    }
    if (publish && !head.claim.trim()) {
      setMessage({ tone: "error", text: "Write the claim before publishing — it is the first thing a reader sees." });
      return;
    }
    if (publish && !hasContent) {
      setMessage({ tone: "error", text: "Write something in the body before publishing." });
      editor.current?.focus();
      return;
    }
    if (busyImage) {
      setMessage({ tone: "error", text: "Wait for the photo to finish uploading." });
      return;
    }

    const was = published;
    setBusy(publish ? (was ? "update" : "publish") : was ? "unpublish" : "draft");
    setMessage(null);
    const sending = snap(head, blocks);
    const res = await fetch("/api/studio/project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id, ...head, facts: factsOf(head.facts), published: publish, blocks,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      setId(data.id);
      setSlug(data.slug);
      setPublished(publish);
      setSavedAs(sending);
      setSavedHere(true);
      setMessage({
        tone: "done",
        text: publish
          ? was ? "Updated. The site shows this version now." : "Published. It is on the site and in the directory now."
          : was ? "Unpublished. It is a draft again." : "Saved as a draft. Only you can see it.",
      });
      refresh();
    } else {
      setMessage({ tone: "error", text: data?.error ?? "Unable to save. Check the connection and try again." });
    }
    setBusy(null);
  };

  const setMade = (i: number, p: Partial<MadeRow>) =>
    set("made", head.made.map((m, k) => (k === i ? { ...m, ...p } : m)));

  return (
    <>
      <RoomHeader room="projects" />
      <TwoPane
        label="Your projects"
        list={
          <ItemList
            noun="project"
            items={projects}
            error={listError}
            openId={id}
            draftTitle={head.title}
            onOpen={open}
            onNew={blank}
          />
        }
      >
        <div className="space-y-4">
          <Field label="Kicker" hint="The small line above the title — “Spatial analysis · Bintaro”">
            <input value={head.kicker} onChange={(e) => set("kicker", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Title" hint="A sentence that says what you found, not what you did">
            <input ref={titleInput} value={head.title} onChange={(e) => set("title", e.target.value)}
              className={`${inputClass} font-medium`} />
          </Field>
          <Field label="Claim" hint="The answer, in one or two sentences, before any of the working">
            <textarea value={head.claim} onChange={(e) => set("claim", e.target.value)} rows={3} className={textareaClass} />
          </Field>
          <Field label="Facts" hint="One per line — year, place, method. Shown as a row under the title">
            <textarea value={head.facts} onChange={(e) => set("facts", e.target.value)} rows={3}
              placeholder={"2026\nBintaro, 22 kelurahan\nPython · GeoPandas"} className={textareaClass} />
          </Field>

          <fieldset className="space-y-2">
            <legend className={labelClass}>Made from</legend>
            <p className={hintClass}>What the work stands on: the data, the tools, the method.</p>
            {head.made.map((m, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] gap-2 items-center">
                <input aria-label={`Row ${i + 1} label`} value={m.label} onChange={(e) => setMade(i, { label: e.target.value })}
                  placeholder="Data" className={inputClass} />
                <input aria-label={`Row ${i + 1} value`} value={m.value} onChange={(e) => setMade(i, { value: e.target.value })}
                  placeholder={i === 0 ? "BPS 2024, OpenStreetMap" : ""} className={inputClass} />
                <button type="button" onClick={() => set("made", head.made.filter((_, k) => k !== i))}
                  aria-label={`Remove row ${i + 1}`}
                  className="grid place-items-center w-11 h-11 rounded-md text-fg-muted hover:text-fg hover:bg-bg-muted transition-colors duration-200">
                  <svg viewBox="0 0 14 14" className="w-3 h-3 stroke-current stroke-[1.5] [stroke-linecap:round]" fill="none" aria-hidden="true">
                    <path d="M3 3l8 8M11 3l-8 8" />
                  </svg>
                </button>
              </div>
            ))}
            <Button onClick={() => set("made", [...head.made, { label: "", value: "" }])}>
              <Plus /> Add a row
            </Button>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Short name" hint="One or two words, for the home page list">
              <input value={head.short} onChange={(e) => set("short", e.target.value)} maxLength={24} className={inputClass} />
            </Field>
            <Field label="Shelf" hint="Which section of the home page">
              <select value={head.track} onChange={(e) => set("track", e.target.value as Track)} className={inputClass}>
                {TRACK_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Method line" hint="Under the name in the directory — “Isochrone · drive-time bands against population”">
            <input value={head.method} onChange={(e) => set("method", e.target.value)} className={inputClass} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Order" hint="Lower comes first on its shelf">
              <input type="number" value={head.sort} onChange={(e) => set("sort", Number(e.target.value) || 0)}
                className={inputClass} />
            </Field>
            <label className="flex items-center gap-3 sm:pt-7">
              <input type="checkbox" checked={head.featured} onChange={(e) => set("featured", e.target.checked)}
                className="w-5 h-5 accent-[var(--fg)]" />
              <span className="text-[13px] text-fg">Featured — first on its shelf</span>
            </label>
          </div>

          <Field label="Opens" hint="Leave empty to open this study at /work/p/…; or a hand-written page, e.g. /work/padel">
            <input value={head.href} onChange={(e) => set("href", e.target.value.trim())}
              placeholder="/work/…" className={`${inputClass} font-mono`} />
          </Field>

          <fieldset className="space-y-4 rounded-lg border border-border p-4">
            <legend className={`${labelClass} px-1`}>Card pictures</legend>
            <AssetPicker square label="Icon" hint="The logo or app icon beside the title"
              value={head.mark} onChange={(v) => set("mark", v)} />
            {[0, 1, 2].map((k) => (
              <AssetPicker key={k}
                label={`Folder sheet ${k + 1}`}
                hint={k === 0 ? "Mockups, screens, a map — the last one sits on top" : undefined}
                value={head.sheets[k]?.src ?? ""}
                onChange={(v) => {
                  const next = [...head.sheets];
                  if (v) next[k] = { src: v, alt: next[k]?.alt || head.title };
                  else next.splice(k, 1);
                  set("sheets", next.filter(Boolean));
                }} />
            ))}
            <AssetPicker label="Index backdrop" hint="Behind the name in the dark index; the first sheet if empty"
              value={head.backdrop} onChange={(v) => set("backdrop", v)} />
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <Field label="Link" hint="Optional — the live app, notebook or repo (https)">
              <input value={head.link} onChange={(e) => set("link", e.target.value.trim())} inputMode="url"
                placeholder="https://…" className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Date">
              <input type="date" value={head.date} onChange={(e) => set("date", e.target.value)} className={inputClass} />
            </Field>
          </div>
        </div>

        <div className="mt-8">
          <BlockEditor
            key={editorKey}
            ref={editor}
            blocks={blocks}
            setBlocks={setBlocks}
            kinds={PROJECT_KINDS}
            captions
            label="The study"
            placeholder="Start with the question. Type ## for a numbered section."
            onSave={() => save(published)}
            onBusyImage={setBusyImage}
          />
          <p className={`${hintClass} mt-3`}>
            Every heading starts a numbered section. Keys, passwords and private repo links are refused on
            publish — keep them out of the study.
          </p>
        </div>

        <ActionBar
          published={published}
          dirty={dirty}
          saved={savedHere}
          busy={busy}
          live={slug ? `/work/p/${slug}` : undefined}
          message={message}
          onDraft={() => save(false)}
          onPublish={() => save(true)}
          onUnpublish={() => save(false)}
        />
      </TwoPane>
    </>
  );
}
