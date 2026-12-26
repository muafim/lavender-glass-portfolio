import { publicEmail } from "../content/contact-email";
import { cache } from "react";
import { connection } from "next/server";
import { backend } from "./backend";
import { visitor } from "./client";
import { SupabaseRepository } from "./supabase";
import { repository } from "./repository";
import { lines, pairs, type Kind, type Store, type Content } from "./model";
import { projectUrl, projectGithubUrl, type Project } from "../content/schema";
import type { TimelineEntry } from "@/content/home";
import { siteOrigin, allowIndexing } from "@/lib/site";

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function month(v: string) {
  if (!v) return "";
  const [y, m] = v.split("-");
  return months[+m - 1] + " " + y;
}
export const period = (f: Content["fields"]) =>
  [month(f.start), f.ongoing ? "Present" : month(f.end)].filter(Boolean).join(" – ");
export function projectSite(store: Store, draft = false) {
  function list(k: Kind) {
    return store.entries
      .filter((e) => e.kind === k && (draft ? e.status !== "archived" : !!e.live))
      .map((e) => ({ id: e.id, aliases: e.aliases, sourcePage: e.sourcePage, ...(draft ? e.work : e.live!) }))
      .sort((a, b) => a.order - b.order);
  }
  const one = (kind: Kind) => list(kind)[0].fields;
  const profile = one("profile"),
    settings = one("settings"),
    contact = { ...one("contact"), email: one("contact").visible ? publicEmail : "" } as Content["fields"],
    about = one("about");
  const social = contact.visible ? contact : ({} as Content["fields"]);
  const identity = {
    name: profile.title,
    role: profile.role,
    logo: settings.logo,
    contact: !!contact.visible,
  };
  const projects = list("projects").map(({ fields: f, gallery, sourcePage, aliases }) => {
    const p: Project = {
      name: f.title,
      slug: f.slug,
      status: "published",
      category: f.category,
      featured: !!f.featured,
      stack: f.stack
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      summary: f.summary,
      sourcePage: sourcePage ?? 0,
      role: f.role,
      period: f.period,
      overview: f.overview,
      problem: f.problem,
      objectives: f.objectives,
      methodology: f.methodology,
      implementation: f.implementation,
      results: f.results,
      limitations: f.limitations,
      lessons: f.lessons,
      github: f.github ? projectGithubUrl.safeParse(f.github).data : undefined,
      documentUrl: f.documentUrl ? projectUrl.safeParse(f.documentUrl).data : undefined,
      presentationUrl: f.presentationUrl ? projectUrl.safeParse(f.presentationUrl).data : undefined,
      demo: f.demo ? projectUrl.safeParse(f.demo).data : undefined,
      gallery: gallery.length
        ? gallery
        : [{ src: "/images/karina-social.png", alt: "Draft awaiting a cover image" }],
    };
    return { ...p, aliases, seoTitle: f.seoTitle, seoDescription: f.seoDescription };
  });
  const skills = list("skills").sort((a, b) => Number(!!b.fields.featured) - Number(!!a.fields.featured));
  const category = (category: string) => skills.filter((e) => e.fields.category === category);
  const tools: [string, string][] = category("Tool").map(({ fields: f }) => [f.title, f.logo]);
  const experience: TimelineEntry[] = list("experience").map(({ fields: f }) => {
    const marks = [f.logo, f.partnerLogo].filter(Boolean).map((src) => ({
      kind: "image" as const,
      src,
      alt:
        store.media.find((a) => a.src === src)?.alt ||
        store.publishedLogoText?.[src] ||
        f.organization + " logo",
    }));
    const responsibilities = [...lines(f.responsibilities), ...lines(f.achievements)];
    return {
      title: f.title,
      organization: f.organization,
      period: period(f),
      status: "published",
      companyMarks: marks.length
        ? marks
        : [
            {
              kind: "initials",
              label: f.organization + " initials",
              value: f.organization
                .split(" ")
                .map((w) => w[0])
                .join("")
                .slice(0, 4),
            },
          ],
      team: f.team,
      employmentType: f.employmentType,
      project: f.project,
      projectLabel: f.projectLabel === "Subject" ? "Subject" : "Project",
      location: f.location,
      detail: f.stack,
      responsibilities: responsibilities.length ? responsibilities : undefined,
    };
  });
  const origin = siteOrigin(settings.canonical || process.env.SITE_URL);
  const indexable =
    !!settings.index &&
    allowIndexing(
      origin,
      draft ||
        process.env.NODE_ENV === "development" ||
        (process.env.PORTFOLIO_PREVIEW === "1" && process.env.VERCEL_ENV !== "production"),
      process.env.VERCEL_ENV,
    );
  return {
    list,
    profile,
    about,
    contact,
    social,
    identity,
    settings,
    origin,
    indexable,
    projects,
    experience,
    tools,
    skills: {
      technical: category("Technical").map((e) => e.fields.title),
      interpersonal: category("Interpersonal").map((e) => e.fields.title),
    },
    workflow: pairs(settings.workflow),
    base: draft ? "/admin/site" : "",
  };
}
// Request-scoped memoization only. Never pass the editor session to the public repository.
export const site = cache(async () => {
  if (backend() !== "supabase") return projectSite(repository.load());
  await connection();
  return projectSite(await new SupabaseRepository(visitor()).load());
});
export type Site = ReturnType<typeof projectSite>;
