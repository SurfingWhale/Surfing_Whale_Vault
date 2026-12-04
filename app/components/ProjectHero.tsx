// app/components/ProjectHero.tsx
//
// The opening of a studio-written case study, after the ark page on
// byblessing.com: the project's number set huge, the title
// large, one paragraph that says what it is, then who did what and with
// what, as a row of labelled columns. Every part comes from a field he fills
// in the studio — the number is the project's place on his shelves, the
// paragraph is the claim, the role line the facts, the columns the
// "made from" rows.
import Link from "next/link";
import type { MadeRow } from "@/app/lib/projects";

export function ProjectHero({
  number,
  title,
  kicker,
  claim,
  facts,
  made,
  link,
  mark,
}: {
  number: number;
  title: string;
  kicker: string;
  claim: string;
  facts: string[];
  made: MadeRow[];
  link: string;
  mark?: string;
}) {
  return (
    <header className="frame pt-6 pb-10">
      <p className="mt-4 font-mono text-[11px] text-fg-muted">{kicker || "Project"}</p>
      <p aria-hidden="true" className="font-light leading-[0.8] tracking-[-0.06em] text-fg-body text-[120px] sm:text-[180px] min-[66rem]:text-[220px] -ml-[0.04em]">
        {String(number).padStart(2, "0")}
      </p>
      <div className="mt-2 flex items-center gap-4">
        {mark && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mark} alt="" aria-hidden="true" width={56} height={56}
            className="w-10 h-10 sm:w-14 sm:h-14 rounded-[12px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.06)]" />
        )}
        <h1 className="text-[40px] sm:text-[64px] min-[66rem]:text-[88px] font-medium tracking-[-0.05em] leading-[0.95] text-fg text-balance">
          {title}
        </h1>
      </div>
      {claim && (
        <p className="mt-6 max-w-[60ch] text-[15px] sm:text-[17px] leading-[1.6] text-fg">{claim}</p>
      )}

      {(facts.length > 0 || made.length > 0) && (
        <div className="mt-14">
          {facts.length > 0 && (
            <>
              <h2 className="text-[28px] sm:text-[40px] font-medium tracking-[-0.045em] leading-none text-fg">At a glance</h2>
              <p className="mt-3 font-mono text-[11px] sm:text-[12px] text-fg-body">{facts.join(", ")}</p>
            </>
          )}
          {made.length > 0 && (
            <dl className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-3">
              {made.map((m) => (
                <div key={m.label}>
                  <dt className="font-mono text-[11px] text-fg-muted">{m.label}</dt>
                  <dd className="mt-1.5 text-[13px] sm:text-[15px] leading-[1.55] text-fg">{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      {link && (
        <p className="mt-8">
          <a href={link} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-fg underline decoration-border-strong underline-offset-[3px] hover:decoration-[var(--accent-soft)] transition-colors duration-200">
            Open the project <span aria-hidden="true" className="ml-1">↗</span>
          </a>
        </p>
      )}
    </header>
  );
}

/** The next project on his shelves, set large with its picture, as ark ends. */
export function NextProject({ href, title, image }: { href: string; title: string; image?: string }) {
  return (
    <section className="frame mt-24 pt-10 border-t border-border">
      <Link href={href} className="group grid gap-6 sm:grid-cols-2 items-end no-underline">
        <div>
          <p className="font-mono text-[11px] text-fg-muted">Next project</p>
          <p className="mt-3 text-[34px] sm:text-[48px] min-[66rem]:text-[64px] font-medium tracking-[-0.045em] leading-[0.98] text-fg text-balance">
            {title}{" "}
            <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:translate-x-2">→</span>
          </p>
        </div>
        {image && (
          <div className="aspect-[16/10] overflow-hidden rounded-[3px] bg-bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" aria-hidden="true" loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          </div>
        )}
      </Link>
    </section>
  );
}
