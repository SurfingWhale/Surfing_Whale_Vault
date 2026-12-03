// app/components/sections/ProjectSectionWrapper.tsx
// Server Component — the shelf (app/lib/shelf.ts), grouped by track.

import { byTrack, getShelf } from "@/app/lib/shelf";
import { ProjectSection } from "./ProjectSection";

export default async function ProjectSectionWrapper() {
  return <ProjectSection groups={byTrack(await getShelf())} />;
}
