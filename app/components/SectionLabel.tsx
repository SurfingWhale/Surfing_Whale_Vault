// app/components/SectionLabel.tsx
// 11px / 500 / 0.14em uppercase, with a 32px gap beneath — the reference
// site's section label, measured from its stylesheet. Inside a .frame-split
// on a wide screen it becomes the section's rail instead (globals.css).
//
// THE NOTE IS NOW THE SECTION'S HEADLINE. Every section on / used to open the
// same way — an 11px label and a 13px grey sentence — nine times down a
// 9,000px page, so nothing below the first screen was ever bigger than 15px.
// That sameness is what read as monotonous, more than any lack of motion.
//
// The label keeps its one specification (the brand book allows one label
// alphabet, and a second would be drift). What changed is the sentence under
// it: its first sentence is set large in the reading face, and the rest of it
// stays at body size underneath. Not Oswald — the brand book keeps that for
// wordmarks, "never as a heading face".
//
// On a wide screen the label sits in a three-column sticky rail, and a large
// sentence in three columns breaks into a stack of single words. So this
// returns two siblings rather than one block: the rail, and the headline,
// which as a direct child of .frame-split lands in the content column beside
// the rail. On a phone the two simply stack.

/** Split a note at its first full stop: the head goes large, the rest stays
 *  at body size. A note with no second sentence is all head. */
function split(note: string): [string, string] {
  const m = note.match(/^([\s\S]+?[.?!])\s+([\s\S]+)$/);
  return m ? [m[1], m[2]] : [note, ""];
}

/** Each word in its own mask, so it slides up from behind its own edge as the
 *  section is reached — the reveal in the reference, done once and then left
 *  alone. Rendered on the server: the words are already in the HTML, so with
 *  no script, or with reduced motion, they are simply there. The spaces stay
 *  as real text between the spans, so the sentence still reads as one to a
 *  screen reader and still wraps where it should. */
function Words({ text }: { text: string }) {
  const words = text.split(/\s+/);
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className="mask-word">
            <span style={{ "--i": Math.min(i, 14) } as React.CSSProperties}>{w}</span>
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}

export function SectionLabel({
  children,
  note,
  as: Tag = "h2",
}: {
  children: React.ReactNode;
  note?: React.ReactNode;
  /**
   * h2 on the home page, where the h1 is the name at the top.
   *
   * On a page of its own — /archive, /photo, /writing — this label IS the
   * page's title, and rendering it as an h2 left those documents with no h1
   * at all. A screen reader user landing there is told the page has sections
   * but never what the page is, and jumping by heading starts at the second
   * level with nothing above it. Nothing changes visually; only the element.
   */
  as?: "h1" | "h2";
}) {
  const [head, rest] = typeof note === "string" ? split(note) : ["", ""];

  return (
    <>
      <div className="mb-6 frame-rail frame-sticky">
        <Tag className="text-[11px] font-medium uppercase tracking-[0.14em] leading-[1.5] text-fg-label">
          {children}
        </Tag>
        {/* A note that is not plain text (a link, a count) keeps the old
            treatment: it cannot be split into words safely. */}
        {note && typeof note !== "string" && (
          <p className="text-[13px] leading-[2] text-fg-body mt-2">{note}</p>
        )}
      </div>
      {head && (
        <div className="section-head mb-10" data-reveal="words">
          <p className="section-head-line">
            <Words text={head} />
          </p>
          {rest && <p className="text-[13px] leading-[2] text-fg-body mt-4 max-w-[46ch]">{rest}</p>}
        </div>
      )}
    </>
  );
}
