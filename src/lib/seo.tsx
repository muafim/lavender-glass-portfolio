import type { Metadata } from "next";
import { preview } from "@/content/mode";
import { profile } from "@/content/profile";
import { allowIndexing, siteOrigin } from "./site";

const origin = siteOrigin(process.env.SITE_URL);
export const indexable = allowIndexing(origin, preview, process.env.VERCEL_ENV);
export const absolute = (path: string) => new URL(path, origin).href;

export function pageMeta(title: string, description: string, path: string, image="/images/karina-social.png", published=true): Metadata {
  const allowed = indexable && published;
  const url = allowed ? absolute(path) : undefined;
  const images = allowed ? [absolute(image)] : undefined;
  return {
    title, description, metadataBase: origin, alternates: url ? {canonical: url} : undefined,
    robots: {index: allowed, follow: allowed},
    openGraph: { title, description, url, type: "website", images },
    twitter: {card:"summary_large_image", title, description, images},
  };
}

export function StructuredData({ type, path, title, description }: {
  type:"ProfilePage"|"CollectionPage"|"CreativeWork"; path:string; title:string; description:string;
}) {
  if (!indexable) return null;
  const person = profile.status === "published" ? {
    "@type":"Person", name: profile.name, sameAs:[profile.linkedin,profile.instagram].filter(Boolean),
  } : undefined;
  const json = { "@context":"https://schema.org", "@type":type, name:title, url:absolute(path), description,
    ...(type === "ProfilePage" ? {mainEntity:person} : {author:person}) };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(json).replace(/</g, "\\u003c")}}/>;
}
