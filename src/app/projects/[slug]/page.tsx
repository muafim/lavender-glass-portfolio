import { notFound, permanentRedirect } from "next/navigation";
import { Study } from "@/components/PublicSite";
import { site } from "@/cms/site";
import { pageMeta } from "@/lib/seo";
// Slugs can be published or redirected after the build. Resolve each request against the live snapshot.
type Props = { params: Promise<{ slug: string }> };
async function find({ params }: Props) {
  const { slug } = await params;
  const { projects } = await site();
  const item = projects.find((p) => p.slug === slug);
  if (!item) {
    const moved = projects.find((p) => p.aliases.includes(slug));
    if (moved) permanentRedirect("/projects/" + moved.slug);
    notFound();
  }
  return item;
}
export async function generateMetadata(props: Props) {
  const p = await find(props);
  return pageMeta(
    p.seoTitle || p.name + " | " + (await site()).identity.name,
    p.seoDescription || p.summary,
    "/projects/" + p.slug,
    p.gallery[0].src,
  );
}
export default async function Page(props: Props) {
  return <Study p={await find(props)} data={await site()} />;
}
