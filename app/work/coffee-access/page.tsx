// app/work/coffee-access/page.tsx
//
// "15 Minutes to Coffee" — Fauzy's isochrone study of Tomoro Coffee against
// housing around Bintaro, from the WIP_Projects Notion database (Oct 2025).
//
// The note is embedded as the document it is (§02) rather than paraphrased.
// An earlier draft rewrote it across four sections of my own prose, which was
// longer than the note and told the reader less about it.
//
// What is left around the document is an English lead-in for a reader who
// cannot read it, and the limits it does not state about itself (§03).
//
// The map is a still. It was not on GitHub or Vercel — Fauzy had it locally
// as a print-to-PDF and sent it over; public/work/coffee/isochrone-tomoro.jpg
// is that single page rendered and cropped. The interactive Leaflet original
// was never saved, and the caption says so, because a picture of a map is not
// a map.
import type { Metadata } from "next";
import { CaseHeader } from "@/app/components/CaseHeader";
import Link from "next/link";
import { DocPreview } from "@/app/components/DocPreview";
import { EmbedFrame } from "@/app/components/EmbedFrame";
import { FieldNote } from "./FieldNote";
import { JsonLd, articleGraph, breadcrumbs } from "@/app/lib/schema";
import { SITE } from "@/app/lib/site";
import { ShareRow } from "@/app/components/ShareRow";
import { prose, ReadBlock, ReadNav, ReadPage, ReadSection } from "@/app/components/Read";

const TITLE = "15 minutes to coffee";
const DESCRIPTION =
  "Mapping how far a Tomoro branch actually reaches around Bintaro, and which housing falls outside it. An isochrone read of access, class and the cost of time.";

export const metadata: Metadata = {
  alternates: { canonical: "/work/coffee-access" },
  title: `${TITLE} — Surfing Whale`,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "article",
    images: [{ url: "/og-surfing-whale.jpg", width: 1200, height: 630, alt: TITLE }],
  },
  twitter: { card: "summary_large_image", images: ["/og-surfing-whale.jpg"] },
};



/** A two-column list without a <table>'s styling problems at 13px. */
function Rows({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="my-5 border-t border-border">
      <div className="grid grid-cols-[1fr_1.4fr] gap-4 py-2 border-b border-border">
        {head.map((h) => (
          <span
            key={h}
            className="text-[11px] uppercase tracking-[0.14em] text-fg-label"
          >
            {h}
          </span>
        ))}
      </div>
      {rows.map((row, i) => (
        <div
          key={i}
          className="grid grid-cols-[1fr_1.4fr] gap-4 py-3 border-b border-border"
        >
          {row.map((cell, k) => (
            <span
              key={k}
              className={
                k === 0
                  ? "text-[13px] leading-[1.8] text-fg"
                  : "text-[13px] leading-[1.8] text-fg-body"
              }
            >
              {cell}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function CoffeeAccessPage() {
  return (
    <ReadPage>
      <JsonLd data={articleGraph({ headline: TITLE, description: DESCRIPTION, url: `${SITE}/work/coffee-access` })} />
      <JsonLd data={breadcrumbs([{ name: "Work", path: "/" }, { name: "15 minutes to coffee", path: "/work/coffee-access" }])} />
      <ReadNav share={{ url: `${SITE}/work/coffee-access`, title: TITLE }} />

      <article className="py-16">
        <ReadBlock>
          <CaseHeader
            scale="display"
            kicker="Field note · October 2025"
            title="15 minutes to coffee"
            facts={["Isochrone", "Bintaro", "2025"]}
            claim="Almost every Tomoro branch in Jabodetabek sits on a road you drive rather than a corridor you commute along — so the fifteen minutes belongs to whoever has a car."
            made={[
              { label: "Method", value: "Drive-time isochrones at 5, 10 and 15 minutes, laid over residential density" },
              { label: "Data", value: "Branch locations scraped from Google Maps; road network from OpenStreetMap" },
              { label: "Built with", value: "Python, Leaflet" },
            ]}
          />
        </ReadBlock>

        <ReadSection number="01" title="The question">
          <p>
            Two things have been growing side by side in the commuter belt
            south of Jakarta: fast-format coffee chains, and mid-market
            housing. Bintaro has plenty of both. That is easy to notice from a
            car window and hard to say anything useful about.
          </p>
          <p>
            So the question was narrowed until it could be measured: does a
            chain like Tomoro sit in a particular spatial relationship to that
            housing, or is it just following main roads? Housing estates are no
            longer only places to sleep — they carry their own small economies,
            shopfronts, coworking, daily services. If the coffee follows the
            estates rather than the traffic, that is a claim about who the
            format is for.
          </p>
        </ReadSection>

        <ReadSection number="02" title="The note itself">
          <EmbedFrame
            image="/work/coffee/isochrone-tomoro.jpg"
            alt="Isochrone map of Jabodetabek: around twenty-eight Tomoro Coffee branches, each with 5, 10 and 15-minute drive-time bands shading from pale to deep red over a CARTO basemap."
            title="Tomoro Coffee — 5, 10 and 15-minute drive-time bands"
            caption="The overlay the three findings were read off. Fauzy still had it as a PDF print; this is that page, cropped. It is a still, not the live Leaflet map — that one was never saved."
            ratio="3 / 2"
          />
          <p>
            Rather than restate it: here is the field note as written — the
            background, the method, the three preliminary findings and the
            argument it closes on. It is in the Indonesian it was written in.
          </p>
          <DocPreview
            title="15 Minutes to Coffee — Bintaro"
            meta="From the WIP_Projects database in Notion, October 2025. Trimmed of the four alternative framings drafted before this one, and of the assistant chatter the page trails off into. The article itself is unedited."
          >
            <FieldNote />
          </DocPreview>
          <Rows
            head={["Layer", "Where it came from"]}
            rows={[
              ["Branch locations", "Scraped from Google Maps and OpenStreetMap"],
              ["5 / 10 / 15-minute reach", "CARTO isochrone API over the Jabodetabek road network"],
              ["Subsidised housing", "Tapera"],
              ["Everything else residential", "OpenStreetMap residential tags"],
            ]}
          />
        </ReadSection>

        <ReadSection number="03" title="What the map showed">
          <p>
            Three things, and they are worth stating rather than leaving in
            the note for a reader to find.
          </p>
          <p>
            <strong>Tomoro clusters in the ten-minute band around sectors
            three to nine.</strong> That is the established middle of Bintaro:
            mid-to-upper housing that has been there long enough to grow
            shopfronts, small offices and daily services around itself. The
            coffee is not spread evenly across the estates. It sits where the
            estates have already turned into small economies.
          </p>
          <p>
            <strong>Ciputat Timur and Pondok Cabe are not covered at all.</strong>{" "}
            Dense housing, no fast-format coffee inside fifteen minutes. Read
            one way that is an expansion gap, which is how a chain would read
            it. Read the other way it is the more interesting finding: two
            places of comparable density, one of which has the format and one
            of which does not.
          </p>
          <p>
            <strong>The branches follow private-vehicle routes, not public
            transport.</strong> Almost every point sits on a road you would
            drive rather than a corridor you would commute along. Which makes
            the fifteen-minute figure quieter than it sounds: it is fifteen
            minutes for someone with a car. Access to coffee, here, is still
            access to a vehicle.
          </p>
          <p>
            That last one is the one worth keeping. The 15-minute city is an
            argument about proximity, and it gets repeated as though proximity
            were the whole of it. What this overlay shows is that the same
            distance is a different amount of time depending on what you can
            afford to travel in — so mapping where the coffee is turns out to
            be a way of mapping who has time to spare.
          </p>
        </ReadSection>

        <ReadSection number="04" title="Where this stops">
          <p>
            These are preliminary findings and they should be read as such.
            They are patterns read off an overlay, not counts: no share of
            estates inside each band has been computed, and no significance
            has been tested. The three above are what the map plainly showed,
            and no more than that.
          </p>
          <p>
            The overlay above is the one those three statements came off, but
            it is a print of it. The interactive Leaflet page it was taken
            from was never saved, so the bands cannot be toggled and no branch
            will give up its name on a tap. That is the difference between
            this study and the padel one next door, where the map is still
            live and embedded.
          </p>
          <p>
            Two limits in the data underneath. Tapera only covers subsidised
            stock, so the non-subsidised side of the comparison rests on
            OpenStreetMap tagging, which is uneven. And there is no
            public-transport layer yet — which is awkward, because the third
            finding is precisely a claim about transport.
          </p>
        </ReadSection>

        <ReadSection number="05" title="What would finish it">
          <p>
            Counting, first: the share of housing inside the ten-minute band
            per zone, so the first finding becomes a number rather than an
            impression.
          </p>
          <p>
            Then the transport layer, to test the car claim properly rather
            than infer it from road type. Then GrabFood and small-business
            density, to see whether the micro-economy leads the coffee or
            follows it. And an interactive map, so the overlay can be examined
            instead of described.
          </p>
        </ReadSection>

        <ReadSection number="06" title="Related">
          <p>
            The same isochrone method, applied to padel courts rather than
            coffee, is the{" "}
            <Link
              href="/#project"
              className="font-medium text-fg underline decoration-border-strong underline-offset-[3px] hover:decoration-[var(--accent-soft)] transition-colors duration-200"
            >
              Padel Bintaro gap analysis
            </Link>{" "}
            in the list of other work — same city, same technique, a different
            thing being placed.
          </p>
        </ReadSection>


        <ShareRow url={`${SITE}/work/coffee-access`} title={TITLE} />
      </article>
    </ReadPage>
  );
}
