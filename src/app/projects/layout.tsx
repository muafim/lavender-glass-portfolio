import { ProjectsShell } from "@/components/PublicSite";
import { site } from "@/cms/site";
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <ProjectsShell data={await site()}>{children}</ProjectsShell>;
}
