import { Listing } from "@/components/PublicSite";
import { site } from "@/cms/site";
import { pageMeta, StructuredData } from "@/lib/seo";
export async function generateMetadata() {
  const { identity, settings } = await site();
  return pageMeta("Projects | " + identity.name, settings.archiveIntro, "/projects");
}
export default async function Projects() {
  const data = await site();
  return (
    <>
      <StructuredData
        type="CollectionPage"
        path="/projects"
        title={data.settings.archiveTitle}
        description={data.settings.archiveIntro}
      />
      <Listing data={data} />
    </>
  );
}
