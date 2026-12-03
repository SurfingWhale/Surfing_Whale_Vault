// app/studio/CopyEditor.tsx
// The copy room: every line of the home page that used to live in code, as a
// field. Grouped the way the page reads, top to bottom. A field changed from
// its original shows a way back to it, so trying a sentence costs nothing.
"use client";

import { useEffect, useMemo, useState } from "react";
import type { CopyField } from "@/app/lib/copy";
import { Button, Field, RoomHeader, inputClass, textareaClass } from "./ui";

export function CopyEditor() {
  const [fields, setFields] = useState<CopyField[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "done" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/studio/copy")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? `HTTP ${r.status}`);
        setFields(d.fields);
        setValues(d.values);
        setSaved(d.values);
        if (!d.connected) setNote({ tone: "error", text: "Supabase is not connected on this deployment, so changes cannot be saved yet." });
      })
      .catch((err) => setNote({ tone: "error", text: `Unable to load the copy. ${err instanceof Error ? err.message : ""}`.trim() }));
  }, []);

  const dirty = useMemo(() => Object.keys(values).some((k) => values[k] !== saved[k]), [values, saved]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const groups = useMemo(() => {
    const out: { name: string; fields: CopyField[] }[] = [];
    for (const f of fields ?? []) {
      const g = out.find((x) => x.name === f.group);
      if (g) g.fields.push(f);
      else out.push({ name: f.group, fields: [f] });
    }
    return out;
  }, [fields]);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const res = await fetch("/api/studio/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (res?.ok) {
      setSaved(values);
      setNote({ tone: "done", text: "Saved. The home page shows it now." });
    } else {
      setNote({ tone: "error", text: d?.error ?? "Unable to save. Check the connection and try again." });
    }
    setBusy(false);
  };

  return (
    <>
      <RoomHeader room="copy" />
      {!fields && !note && <p className="text-[13px] text-fg-muted">Loading…</p>}

      <div className="space-y-12 max-w-[720px]">
        {groups.map((g) => (
          <section key={g.name} aria-labelledby={`copy-${g.name}`}>
            <h3 id={`copy-${g.name}`} className="text-[13px] font-medium text-fg mb-4 pb-2 border-b border-border">
              {g.name}
            </h3>
            <div className="space-y-5">
              {g.fields.map((f) => {
                const v = values[f.key] ?? "";
                const changed = v.trim() !== f.default;
                return (
                  <div key={f.key}>
                    <Field label={f.label} hint={f.hint}>
                      {f.long ? (
                        <textarea
                          value={v}
                          rows={Math.min(10, Math.max(3, Math.ceil(v.length / 70)))}
                          maxLength={f.max}
                          onChange={(e) => setValues((x) => ({ ...x, [f.key]: e.target.value }))}
                          className={textareaClass}
                        />
                      ) : (
                        <input
                          value={v}
                          maxLength={f.max}
                          onChange={(e) => setValues((x) => ({ ...x, [f.key]: e.target.value }))}
                          className={inputClass}
                        />
                      )}
                    </Field>
                    {changed && (
                      <button
                        type="button"
                        onClick={() => setValues((x) => ({ ...x, [f.key]: f.default }))}
                        className="mt-1.5 min-h-11 text-[11px] text-fg-body underline decoration-border-strong underline-offset-[3px] hover:text-fg"
                      >
                        Back to the original
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {fields && (
        <div className="sticky bottom-0 -mx-6 px-6 py-4 mt-10 bg-bg/90 backdrop-blur border-t border-border flex flex-wrap items-center gap-4">
          <Button variant="primary" onClick={save} disabled={busy || !dirty}>
            {busy ? "Saving…" : "Save"}
          </Button>
          <span aria-live="polite" className={`text-[13px] ${note?.tone === "error" ? "text-fg" : "text-fg-body"}`}>
            {note?.text ?? (dirty ? "Unsaved changes." : "Everything is saved.")}
          </span>
        </div>
      )}
    </>
  );
}
