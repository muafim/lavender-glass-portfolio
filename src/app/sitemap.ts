import type { MetadataRoute } from "next";
import { indexable, absolute } from "@/lib/seo";
import { projects } from "@/content/projects";
import { showHomeContent } from "@/content/home";
import { profile } from "@/content/profile";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexable) return [];
  return [
    ...(showHomeContent && profile.status === "published" ? [{url: absolute("/")}] : []),
    ...(projects.length ? [{url: absolute("/projects")}] : []),
    ...projects.filter(p => p.status === "published").map(p => ({url: absolute("/projects/" + p.slug)})),
  ];
}
