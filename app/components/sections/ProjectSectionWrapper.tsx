// app/components/sections/ProjectSectionWrapper.tsx
// Server Component — reads the projects written in /studio → Projects.

import { listProjects } from "@/app/lib/projects";
import { visualFor } from "@/app/lib/projectVisuals";
import { ProjectSection, type ProjectCard } from "./ProjectSection";

export default async function ProjectSectionWrapper() {
  const projects: ProjectCard[] = (await listProjects()).map((p) => ({
    slug: p.slug,
    title: p.title,
    subtitle: p.method || p.kicker,
    // A card with no picture is a blank rectangle with a title under it.
    // Where the project has no cover, a screenshot committed to public/ for
    // that slug stands in. His own cover always wins.
    image: p.cover || visualFor(p.slug)?.image || "",
  }));
  return <ProjectSection projects={projects} />;
}
