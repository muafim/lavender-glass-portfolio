import type { MetadataRoute } from "next";
import { site } from "@/cms/site";
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { indexable, origin } = await site();
  return indexable
    ? {
        rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/admin/"] },
        sitemap: new URL("/sitemap.xml", origin).href,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
