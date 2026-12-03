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
import { MarkSheet } from "@/app/components/FinanceSheets";
import { MapSheet, IsoSheet } from "@/app/components/PadelSheets";

/** A project written in /studio, as a card. Plain data: this is a client file. */
export interface ProjectCard {
    slug: string;
    title: string;
    subtitle: string;
    image: string;
}

interface Props { projects: ProjectCard[]; }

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

// Work with a page of its own on this site. Order is strongest first, not
// chronological — this is the list a stranger reads top-down.
//
// Every subtitle opens with the method, because the titles are written to be
// read and a method is written to be scanned, and those are two different
// visitors. Each one is only claiming what its own page can show: the padel
// study really does put scraped listings against BPS population figures, the
// finance one really does prorate against working days. Nothing here is a
// keyword added to be found.
const WRITTEN_UP = [
    {
        href: "/work/dalrs",
        title: "Tahu siapa memegang setiap barang, setiap saat",
        subtitle: "Product · asset custody, hand-over with evidence, monthly reconciliation",
        sheets: sheetsFrom(
            ["/work/dalrs/app-dashboard.webp", "/work/dalrs/app-movements.webp", "/work/dalrs/app-reconciliation.webp"],
            "DALRS: the dashboard, the hand-over screen, and a monthly reconciliation."
        ),
    },
    {
        href: "/work/salespal",
        title: "The CRM opens with a form. This one opens with today.",
        subtitle: "Product · a PWA that reads the WhatsApp chat instead of asking for it",
        sheets: sheetsFrom(
            ["/work/sheets/salespal-1.jpg", "/work/sheets/salespal-2.jpg", "/work/sheets/salespal-3.jpg"],
            "SalesPal: the home screen, the potential score, and a customer profile built from a chat export."
        ),
    },
    {
        href: "/work/coffee-access",
        title: "15 minutes to coffee",
        subtitle: "Isochrone · drive-time bands against where people live",
        sheets: sheetsFrom(
            ["/work/sheets/coffee-1.jpg", "/work/sheets/coffee-3.jpg", "/work/sheets/coffee-2.jpg"],
            "The Tomoro isochrone map: drive-time bands over Jabodetabek."
        ),
    },
    {
        href: "/work/crime-la",
        title: "Reading Los Angeles by its crime reports",
        subtitle: "Early work · pandas, folium, EDA and prediction, 2023",
        sheets: sheetsFrom(
            ["/work/sheets/crime-1.jpg", "/work/sheets/crime-3.jpg", "/work/sheets/crime-2.jpg"],
            "Charts from the Los Angeles crime analysis."
        ),
    },
    {
        href: "/work/tracker-doc",
        title: "TrackerDoc",
        subtitle: "Internal tool · Sheets and Apps Script, an approval queue",
        sheets: sheetsFrom(
            ["/work/tracker/approval-flow.svg"],
            "The document approval flow, as a diagram."
        ),
    },
];

export function ProjectSection({ projects }: Props) {
    return (
        <section className="w-full py-24 border-t border-border section-rule">
        <div id="project" data-reveal className="frame">

            {/* ── Tier one: the featured case study ─────────────────────── */}
            <div className="frame-split">
            <div data-spot className="frame-rail frame-sticky">
            <SectionLabel note="The longer story behind how I think about data.">
            Selected case studies
            </SectionLabel>
            </div>

            {/* Two, not one. A single featured folder said the finance
                dashboard was the work and everything else was a footnote,
                which was never true. */}
            <FolderRail label="Selected case studies" className="min-w-0">
            <CaseFolder
                href="/work/finance-dashboard"
                title="A ledger that behaves like a product"
                subtitle="Double-entry GL · reconciliation, prorate on working days, forecasting"
                sheets={FINANCE_SHEETS}
            />
            <CaseFolder
                href="/work/padel"
                title="Padel, and the moat nobody has dug"
                subtitle="Gap analysis · 140 courts against BPS population, 22 kelurahan"
                sheets={PADEL_SHEETS}
            />
            </FolderRail>
            </div>

            {/* ── Tier two: everything else, as a list ──────────────────── */}
            <div data-reveal style={{ ["--reveal-delay" as string]: "90ms" }} className="mt-16 frame-split">
            <div data-spot className="frame-rail frame-sticky">
            <SectionLabel note={`${projects.length + WRITTEN_UP.length} projects.`}>
                Other work
            </SectionLabel>
            </div>

            {/* Folders, not a list. The small square thumbnails read as a
                different species from the two featured folders above; these
                are the same component at the same scale. */}
            <FolderRail label="Other work" className="min-w-0">
                {WRITTEN_UP.map((w) => (
                <CaseFolder
                    key={w.href}
                    href={w.href}
                    title={w.title}
                    subtitle={w.subtitle}
                    sheets={w.sheets}
                />
                ))}

                {projects.map((project) => (
                <CaseFolder
                    key={project.slug}
                    href={`/work/p/${project.slug}`}
                    title={project.title}
                    subtitle={project.subtitle}
                    sheets={project.image ? sheetsFrom([project.image], "") : undefined}
                />
                ))}
            </FolderRail>
            </div>
        </div>
        </section>
    );
}
