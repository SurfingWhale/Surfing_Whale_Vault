// app/work/p/[slug]/page.tsx
//
// A case study written in /studio → Projects. It used to be a Notion row read
// through a four-part gate; now it is a row in surfingwhale_projects with one
// switch, published or not, and it is laid out like the hand-written studies:
// CaseHeader first, then the opening, then a numbered section per heading.
//
// The access gate still applies. With it on, a visitor who has not been
// approved gets the header and the opening section, and the rest stays on the
// server rather than being sent and hidden.
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CaseHeader } from "@/app/components/CaseHeader";
import { ProjectBody, split } from "@/app/components/ProjectBody";
import { ReadBlock, ReadNav, ReadPage } from "@/app/components/Read";
import { ShareRow } from "@/app/components/ShareRow";
import { AccessProvider } from "@/app/components/AccessGate";
import { ReadMoreGate } from "@/app/components/ReadMoreGate";
import { JsonLd, articleGraph, breadcrumbs } from "@/app/lib/schema";
import { SITE } from "@/app/lib/site";
import { gateEnabled, isReader } from "@/app/lib/accessSession";
import { SUPERSEDED, getProject, listProjects, publicBlocks } from "@/app/lib/projects";

export const revalidate = 60;

type Params = { params: Promise<{ slug: string }> };

/**
 * Where this address really lives, if not here. A project whose card still
 * points at a hand-written page (href) goes there — its words are being
 * rewritten in the studio and are not the published version yet. An old
 * Notion address goes to the page that replaced it, unless a published
 * project written here has taken the address over.
 */
function elsewhere(slug: string, project: Awaited<ReturnType<typeof getProject>>): string | null {
  if (project?.published && project.href) return project.href;
  if (project?.published) return null;
  return SUPERSEDED[slug] ?? null;
}

export async function generateStaticParams() {
  return (await listProjects()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  // A superseded address has no project of its own any more, so this would
  // otherwise title the redirect "Not found".
  const project = await getProject(slug);
  const away = elsewhere(slug, project);
  if (away) return { alternates: { canonical: away } };
  if (!project || !project.published) return { title: "Not found — Surfing Whale" };

  // The claim is the page's own first sentence, so a link pasted into a chat
  // previews the answer rather than a slogan.
  const description = project.claim.slice(0, 200) || project.method || project.title;
  const preview = project.cover || "/og-surfing-whale.jpg";
  return {
    alternates: { canonical: `/work/p/${slug}` },
    title: `${project.title} — Surfing Whale`,
    description,
    openGraph: { title: project.title, description, type: "article", images: [{ url: preview, alt: project.title }] },
    twitter: { card: "summary_large_image", images: [preview] },
  };
}

const linkish =
  "text-[13px] font-medium text-fg underline decoration-border-strong underline-offset-[3px] hover:decoration-[var(--accent-soft)] transition-colors duration-200";

export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  // These addresses belonged to Notion rows that have written-up pages now.
  // Links to them are in other people's chats; send them on, not to a 404.
  const project = await getProject(slug);
  const away = elsewhere(slug, project);
  if (away) permanentRedirect(away);
  // A draft has an address but no business being readable by it.
  if (!project || !project.published) notFound();

  const parts = split(publicBlocks(project.blocks));
  const locked = gateEnabled() && !(await isReader());
  // Locked: the opening — or, with no opening, the first numbered section.
  const shown = locked ? parts.slice(0, 1) : parts;
  const withheld = locked && parts.length > shown.length;
  const url = `${SITE}/work/p/${slug}`;
  const facts = project.facts.length ? project.facts : project.date ? [project.date.slice(0, 4)] : [];

  return (
    <ReadPage>
      <JsonLd
        data={articleGraph({
          headline: project.title,
          description: project.claim || undefined,
          url,
          image: project.cover || undefined,
          datePublished: project.date || undefined,
        })}
      />
      <JsonLd data={breadcrumbs([{ name: "Work", path: "/" }, { name: project.title, path: `/work/p/${slug}` }])} />
      <ReadNav share={{ url, title: project.title }} />

      <article className="py-16">
        <ReadBlock>
          <CaseHeader
            scale="display"
            kicker={project.kicker || undefined}
            title={project.title}
            facts={facts}
            claim={project.claim}
            made={project.made}
          />
          {project.link && (
            <p className="-mt-4 mb-10">
              <a href={project.link} target="_blank" rel="noopener noreferrer" className={linkish}>
                Open the project <span aria-hidden="true">↗</span>
              </a>
            </p>
          )}
        </ReadBlock>

        {shown.length === 0 ? (
          <ReadBlock text>
            <p className="text-fg-muted">Nothing written up for this one yet.</p>
          </ReadBlock>
        ) : (
          <ProjectBody parts={shown} />
        )}

        {withheld && (
          <ReadBlock>
            <AccessProvider>
              <ReadMoreGate reason="Project" />
            </AccessProvider>
          </ReadBlock>
        )}

        <ShareRow url={url} title={project.title} />
      </article>
    </ReadPage>
  );
}
