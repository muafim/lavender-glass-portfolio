import type { MetadataRoute } from "next";
import { site } from "@/cms/site";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { origin, indexable, projects } = await site();
  return indexable
    ? ["/", "/projects", ...projects.map((p) => "/projects/" + p.slug)].map((path) => ({
        url: new URL(path, origin).href,
      }))
    : [];
}
