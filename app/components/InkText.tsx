// app/components/InkText.tsx
//
// Prose that inks in as it is read. Every word starts as a faint, slightly
// soft ghost of itself and darkens as it rises up the screen, line by line —
// tied to the scroll, not fired once: it follows the thumb, stops when the
// thumb stops, and fades back if the reader scrolls up.
//
// WHY. "Tulisannya flat sekali." Every paragraph on the site arrived the same
// way, a 10px fade-up the moment it entered, already over before the eye got
// there. Text is the one thing a reader looks at for longer than a second,
// and it was the only thing that did nothing while they did.
//
// The words are real text in the page, a space between each, so copying,
// search, translation and screen readers get the sentence as written. The
// spans only exist to be inked. No script: a CSS scroll timeline per word
// (globals.css, "Ink"). Where scroll timelines do not exist the paragraph
// falls back to a one-shot ink-in through the Reveal observer, and under
// reduced motion it is simply text.
import { createElement } from "react";

export function InkText({
  text,
  as = "p",
  className = "",
}: {
  text: string;
  as?: "p" | "div" | "span";
  className?: string;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return createElement(
    as,
    { className: `ink ${className}`, "data-reveal": "ink" },
    words.map((w, k) => (
      <span key={k}>
        <span className="ink-word" style={{ ["--k" as string]: k }}>
          {w}
        </span>
        {k < words.length - 1 ? " " : null}
      </span>
    ))
  );
}
