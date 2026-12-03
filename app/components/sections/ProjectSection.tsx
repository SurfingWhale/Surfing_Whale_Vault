"use client";
// app/components/sections/ProjectSection.tsx
//
// Two tiers, following the reference site's structure rather than a carousel
// of thumbnails: one featured case study given room, then the rest as a
// typographic list. In the list the name and the sentence carry the work and
// the screenshot only surfaces on hover — image second, text first.
//
// The Three.js particle backdrop was archived alongside Spline — PRD v2 §6.

import { SectionLabel } from "@/app/components/SectionLabel";
import { CaseFolder } from "@/app/components/CaseFolder";
import { FolderRail } from "@/app/components/FolderRail";
import type { ShelfCard } from "@/app/lib/shelf";
import { MarkSheet } from "@/app/components/FinanceSheets";
import { MapSheet, IsoSheet } from "@/app/components/PadelSheets";

// The recap on the left, the mark on the right, Beranda in the middle. Order
// here is paint order, not layout — Beranda is listed last so it is the sheet
// on top of the pile while the folder is shut.
const FINANCE_SHEETS = [
    {
        src: "/work/finance/sheet-recap.jpg",
        alt: "The monthly recap card: a looping MONTHLY RECAP ribbon over the month's persona.",
        closed: { x: "-11%", r: "-4deg" }, open: { x: "-50%", r: "-9deg" },
    },
    { art: <MarkSheet />, closed: { x: "11%", r: "4deg" }, open: { x: "50%", r: "9deg" } },
    {
        src: "/work/finance/sheet-beranda.jpg",
        alt: "The app's home screen: liquid funds with the balance hidden, income and spending, and the section shortcuts.",
        closed: { x: "0%", r: "0deg" }, open: { x: "0%", r: "0deg" },
    },
];

// The Bintaro gap map on the outer sheets, the saturated core of the Pondok
// Labu isochrone map on top. Only the sheet's top fifth clears the flap when
// the folder is shut, and a slab of overlapping isochrone lines survives that
// crop where the previous artwork — grey bars — just read as a skeleton.
const PADEL_SHEETS = [
    { art: <MapSheet />, closed: { x: "-11%", r: "-4deg" }, open: { x: "-50%", r: "-9deg" } },
    { art: <MapSheet />, closed: { x: "11%", r: "4deg" }, open: { x: "50%", r: "9deg" } },
    { art: <IsoSheet />, closed: { x: "0%", r: "0deg" }, open: { x: "0%", r: "0deg" } },
];

// The three resting/opening offsets every folder uses, so a folder made from
// two sheets fans the same way as one made from three.
const FAN = [
    { closed: { x: "-11%", r: "-4deg" }, open: { x: "-50%", r: "-9deg" } },
    { closed: { x: "11%", r: "4deg" }, open: { x: "50%", r: "9deg" } },
    { closed: { x: "0%", r: "0deg" }, open: { x: "0%", r: "0deg" } },
];

/** Build a folder's sheets from image paths, in paint order — last is on top. */
const sheetsFrom = (srcs: string[], alt: string) =>
    srcs.slice(0, 3).map((src, i) => ({ src, alt, ...FAN[i] }));

// Pictures drawn for two of the studies rather than screenshotted. They stand
// in only until a picture is set for that card in the studio; his own
// pictures always win.
const BUILT_IN: Record<string, typeof FINANCE_SHEETS> = {
    "/work/finance-dashboard": FINANCE_SHEETS,
    "/work/padel": PADEL_SHEETS,
};

interface Props {
    groups: { track: string; label: string; cards: ShelfCard[] }[];
}

export function ProjectSection({ groups }: Props) {
    return (
        <section className="w-full py-24 border-t border-border section-rule">
        <div id="project" className="frame">
            {/* One shelf per track — data analysis, apps, early work — each a
                deck of folders on a phone and a grid on anything wider. Which
                shelf a project sits on, and where, is set in the studio. */}
            {groups.map((g, i) => (
            <div
                key={g.track}
                data-reveal
                data-track={g.track}
                style={{ ["--reveal-delay" as string]: `${i * 90}ms` }}
                className={`frame-split ${i > 0 ? "mt-20" : ""}`}
            >
                <div data-spot className="frame-rail frame-sticky">
                <SectionLabel note={`${g.cards.length} ${g.cards.length === 1 ? "project" : "projects"}.`}>
                    {g.label}
                </SectionLabel>
                </div>
                <FolderRail label={g.label} className="min-w-0">
                {g.cards.map((c) => (
                    <CaseFolder
                    key={c.href}
                    href={c.href}
                    title={c.title}
                    subtitle={c.method}
                    mark={c.mark}
                    sheets={
                        c.sheets.length
                        ? sheetsFrom(c.sheets.map((x) => x.src), c.sheets[0].alt || c.title)
                        : BUILT_IN[c.href]
                    }
                    />
                ))}
                </FolderRail>
            </div>
            ))}
        </div>
        </section>
    );
}
