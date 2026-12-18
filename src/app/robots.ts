import type { MetadataRoute } from "next";
import { projects } from "@/content/projects";
import { showHomeContent } from "@/content/home";
import { showProfile } from "@/content/profile";
import { absolute, indexable } from "@/lib/seo";
export default function robots(): MetadataRoute.Robots {
  return indexable && (projects.length > 0 || (showProfile && showHomeContent)) ? {rules: {userAgent:"*",allow:"/",disallow:"/api/"},sitemap:absolute("/sitemap.xml")}
    : {rules: {userAgent:"*",disallow:"/"}};
}
