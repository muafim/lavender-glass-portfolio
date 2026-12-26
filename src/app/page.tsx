import { Homepage } from "@/components/PublicSite";
import { site } from "@/cms/site";
import { pageMeta, StructuredData } from "@/lib/seo";
export async function generateMetadata() {
  const { profile, settings: s } = await site();
  return pageMeta(s.seoTitle || profile.title + " | " + profile.role, s.meta, "/");
}
export default async function Home() {
  const data = await site();
  return (
    <>
      <StructuredData
        type="ProfilePage"
        title={String((await generateMetadata()).title)}
        path="/"
        description={data.settings.meta}
      />
      <Homepage data={data} />
    </>
  );
}
