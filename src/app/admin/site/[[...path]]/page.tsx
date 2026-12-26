import { session } from "@/cms/session";
import { notFound, redirect } from "next/navigation";
import { projectSite } from "@/cms/site";
import { backend } from "@/cms/backend";
import { ProjectsShell, Study, Listing, Homepage } from "@/components/PublicSite";
export default async function Preview({ params }: { params: Promise<{ path?: string[] }> }) {
  if (backend() === "source") notFound();
  const access = await session();
  if (!access) redirect("/admin/login");
  const { path = [] } = await params;
  const store = await access.repo.load(true);
  if (!store.entries.length) redirect("/admin");
  const data = projectSite(store, true);
  if (!path.length) return <Homepage data={data} />;
  if (path[0] !== "projects" || path.length > 2) notFound();
  const item = data.projects.find((p) => p.slug === path[1]);
  if (path[1] && !item) notFound();
  return (
    <ProjectsShell data={data}>
      {item ? <Study data={data} p={item} /> : <Listing data={data} />}
    </ProjectsShell>
  );
}
