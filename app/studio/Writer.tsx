// app/studio/Writer.tsx
// The posts room. The body is written in the shared block editor
// (./BlockEditor.tsx), which projects use too; this file is the post's own
// fields, the list, and saving.
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Block, PostMeta } from "@/app/lib/writing";
import { BlockEditor, POST_KINDS, countWords, emptyBody, type BlockEditorHandle } from "./BlockEditor";
import {
  ActionBar,
  Field,
  ItemList,
  RoomHeader,
  TwoPane,
  inputClass,
  type Busy,
  type Item,
  type Message,
} from "@/app/studio/ui";

const today = () => new Date().toISOString().slice(0, 10);

/** What the form holds, as one comparable string — "unsaved" is a difference. */
const snap = (title: string, standfirst: string, date: string, blocks: Block[]) =>
  JSON.stringify([title, standfirst, date, blocks]);

interface Loaded {
  id?: string;
  slug?: string;
  title: string;
  standfirst: string;
  date: string;
  published: boolean;
  blocks: Block[];
}

export function Writer() {
  const [posts, setPosts] = useState<PostMeta[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [id, setId] = useState<string | undefined>();
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [standfirst, setStandfirst] = useState("");
  const [date, setDate] = useState(today);
  const [published, setPublished] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>(emptyBody);
  const [savedAs, setSavedAs] = useState(() => snap("", "", today(), emptyBody()));
  const [savedHere, setSavedHere] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [busyImage, setBusyImage] = useState(false);
  // Remounts the editor on open/new, so its photo note and picker reset.
  const [editorKey, setEditorKey] = useState(0);

  const editor = useRef<BlockEditorHandle>(null);
  const titleInput = useRef<HTMLInputElement>(null);

  const dirty = snap(title, standfirst, date, blocks) !== savedAs;

  const refresh = useCallback(() => {
    fetch("/api/studio/post")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
        setPosts(d.posts ?? []);
        setListError(null);
      })
      .catch((err) => {
        setPosts([]);
        setListError(`Unable to load your posts. ${err instanceof Error ? err.message : ""}`.trim());
      });
  }, []);
  useEffect(refresh, [refresh]);

  // Closing the tab on unsaved writing asks first. A phone that reloads a
  // backgrounded tab does not ask anyone, which is why the bar says
  // "unsaved changes" in plain words the whole time.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const load = (p: Loaded) => {
    setId(p.id);
    setSlug(p.slug ?? "");
    setTitle(p.title);
    setStandfirst(p.standfirst);
    setDate(p.date);
    setPublished(p.published);
    setBlocks(p.blocks);
    setSavedAs(snap(p.title, p.standfirst, p.date, p.blocks));
    setSavedHere(false);
    setMessage(null);
    setEditorKey((k) => k + 1);
  };

  const leave = () =>
    !dirty || window.confirm("Leave this post without saving? The changes since your last save will be lost.");

  const blank = () => {
    if (!leave()) return;
    load({ title: "", standfirst: "", date: today(), published: false, blocks: emptyBody() });
    titleInput.current?.focus();
  };

  const open = async (item: Item) => {
    if (item.id === id || !leave()) return;
    const res = await fetch(`/api/studio/post?slug=${encodeURIComponent(item.slug)}`).catch(() => null);
    if (!res?.ok) return setMessage({ tone: "error", text: "Unable to open that one. Try again in a moment." });
    const { post } = await res.json();
    load({
      id: post.id,
      slug: post.slug,
      title: post.title,
      standfirst: post.standfirst,
      date: post.date || today(),
      published: post.published,
      blocks: post.blocks?.length ? post.blocks : emptyBody(),
    });
  };

  const words = countWords(blocks);
  const hasContent = words > 0 || blocks.some((b) => b.kind === "image");

  // The buttons stay pressable with something missing and say what it is,
  // rather than greying out and leaving the reason to be guessed.
  const save = async (publish: boolean) => {
    if (busy) return;
    if (!title.trim()) {
      setMessage({ tone: "error", text: "Add a title first." });
      titleInput.current?.focus();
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
    const sending = snap(title, standfirst, date, blocks);
    const res = await fetch("/api/studio/post", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, title, standfirst, date, published: publish, blocks }),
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
          ? was
            ? "Updated. The site shows this version now."
            : "Published. It is on the site now."
          : was
            ? "Unpublished. It is a draft again."
            : "Saved as a draft. Only you can see it.",
      });
      refresh();
    } else {
      setMessage({
        tone: "error",
        text: data?.error ?? "Unable to save. Check the connection and try again.",
      });
    }
    setBusy(null);
  };

  return (
    <>
      <RoomHeader room="write" />
      <TwoPane
        label="Your posts"
        list={
          <ItemList
            noun="post"
            items={posts}
            error={listError}
            openId={id}
            draftTitle={title}
            onOpen={open}
            onNew={blank}
          />
        }
      >
        <div className="space-y-4">
          <Field label="Title">
            <input
              ref={titleInput}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${inputClass} font-medium`}
            />
          </Field>
          <Field label="Standfirst" hint="One line under the title">
            <input value={standfirst} onChange={(e) => setStandfirst(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Date" className="w-full max-w-[200px]">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Field>
        </div>

        <div className="mt-6">
          <BlockEditor
            key={editorKey}
            ref={editor}
            blocks={blocks}
            setBlocks={setBlocks}
            kinds={POST_KINDS}
            // The keyboard shortcut keeps whatever state the post is in: a
            // draft stays a draft, a live post is updated. Publishing is
            // always a press.
            onSave={() => save(published)}
            onBusyImage={setBusyImage}
          />
        </div>

        <ActionBar
          published={published}
          dirty={dirty}
          saved={savedHere}
          busy={busy}
          live={slug ? `/writing/${slug}` : undefined}
          message={message}
          onDraft={() => save(false)}
          onPublish={() => save(true)}
          onUnpublish={() => save(false)}
        />
      </TwoPane>
    </>
  );
}
