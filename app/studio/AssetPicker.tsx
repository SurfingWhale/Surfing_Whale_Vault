// app/studio/AssetPicker.tsx
// One picture slot on a project card — the icon, a folder sheet, the index
// backdrop. Upload a file, pick one from the library, or keep one already on
// the site; the slot shows what the card will show.
//
// The folder and the index are what a visitor sees before any words, and
// they were the one part of a project that could only be changed in code:
// the logos, mockups and map exports he made never reached them.
"use client";

import { useRef, useState } from "react";
import { sendPhoto } from "@/app/darkroom/sendPhoto";
import { LibraryPicker } from "./LibraryPicker";
import { Button, hintClass, labelClass } from "./ui";

export function AssetPicker({
  label,
  hint,
  value,
  onChange,
  square = false,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  /** An icon: shown square and small. */
  square?: boolean;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  const upload = async (files: FileList | null) => {
    const f = files && Array.from(files).find((x) => x.type.startsWith("image/"));
    if (!f) return;
    setBusy(true);
    setNote(null);
    try {
      const shot = await sendPhoto(f);
      onChange(shot.url);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Unable to add that picture.");
    }
    setBusy(false);
  };

  return (
    <div className="flex items-start gap-3">
      <div
        className={`shrink-0 grid place-items-center overflow-hidden border border-border bg-bg-muted ${
          square ? "w-14 h-14 rounded-[12px]" : "w-24 h-[72px] rounded-md"
        }`}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-[11px] text-fg-muted">None</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={labelClass}>{label}</p>
        {hint && <p className={hintClass}>{hint}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          <Button onClick={() => file.current?.click()} disabled={busy}>
            {busy ? "Uploading…" : "Upload"}
          </Button>
          <Button onClick={() => setPicking(true)}>From library</Button>
          {value && (
            <Button variant="quiet" onClick={() => onChange("")}>
              Remove
            </Button>
          )}
        </div>
        <input ref={file} type="file" accept="image/*" hidden
          aria-label={`Upload ${label}`}
          onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        <LibraryPicker open={picking} multiple={false}
          onPick={([p]) => { if (p) onChange(p.url); }} onClose={() => setPicking(false)} />
        {note && <p role="status" className="text-[11px] leading-[1.6] text-fg-body mt-1">{note}</p>}
      </div>
    </div>
  );
}
