import type { Metadata } from "next";
import { site } from "@/cms/site";
export async function pageMeta(
  title: string,
  description: string,
  path: string,
  image?: string,
): Promise<Metadata> {
  const { settings: s, indexable, origin } = await site();
  const url = indexable ? new URL(path, origin).href : undefined;
  const src = image || s.shareImage;
  const images = indexable && src ? [new URL(src, origin).href] : undefined;
  const social = {
    title: path === "/" ? s.shareTitle || title : title,
    description: path === "/" ? s.shareDescription || description : description,
    images,
  };
  return {
    title,
    description,
    applicationName: s.title,
    metadataBase: origin,
    alternates: url ? { canonical: url } : undefined,
    robots: { index: indexable, follow: indexable },
    icons: { icon: s.favicon || "/icon.svg" },
    openGraph: { ...social, siteName: s.title, url, type: "website" },
    twitter: { ...social, card: "summary_large_image" },
  };
}
export async function StructuredData({
  type,
  path,
  title,
  description,
}: {
  type: string;
  path: string;
  title: string;
  description: string;
}) {
  const { origin, indexable, profile, social } = await site();
  if (!indexable) return null;
  const person = {
    "@type": "Person",
    name: profile.title,
    alternateName: profile.fullName,
    sameAs: [social.linkedin, social.instagram, social.github].filter(Boolean),
  };
  const json = {
    "@context": "https://schema.org",
    "@type": type,
    name: title,
    url: new URL(path, origin).href,
    description,
    ...(type === "ProfilePage" ? { mainEntity: person } : { author: person }),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, "\\u003c") }}
    />
  );
}
