import {
  about,
  skills,
  tools,
  workflow,
  journey,
  committees,
  publications,
  focusAreas,
} from "../content/home";
import { profile } from "../content/profile";
import { projects } from "../content/projects";
import { blank, original, portrait, fields, type Kind, type Store, type Slide, type Asset } from "./model";

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function dates(period = "") {
  const [a, b] = period.split(" – ");
  function date(s: string) {
    const [m, y] = s.split(" ");
    return (y ?? b.split(" ")[1]) + "-" + String(months.indexOf(m) + 1).padStart(2, "0");
  }
  return period ? { start: date(a), end: b === "Present" ? "" : date(b), ongoing: b === "Present" } : {};
}
export function seed(now = new Date().toISOString()) {
  const store: Store = { version: 1, revision: 0, entries: [], media: [] };
  function media(src: string, category: Asset["category"], alt: string) {
    if (!src || store.media.some((a) => a.src === src)) return;
    const id = src === portrait ? "studio" : "seed-" + store.media.length;
    store.media.push({
      id,
      src,
      name: src === portrait ? "Karina Wahyu · Studio.webp" : src.split("/").at(-1)!,
      alt,
      category,
      caption: "",
      original: true,
      type: src.endsWith(".svg") ? "image/svg+xml" : src.endsWith(".png") ? "image/png" : "image/webp",
      size: 0,
      created: now,
      updated: now,
    });
  }
  function add(kind: Kind, values: Record<string, unknown>, gallery: Slide[] = [], sourcePage?: number) {
    const order = store.entries.filter((e) => e.kind === kind).length + 1;
    const work = blank(kind, order);
    for (const [key] of fields(kind)) {
      const v = values[key];
      if (v != null)
        work.fields[key] = Array.isArray(v)
          ? v.join("\n")
          : typeof v === "boolean"
            ? v
              ? "yes"
              : ""
            : String(v);
    }
    work.gallery = gallery;
    store.entries.push({
      id: kind + "-" + order,
      kind,
      created: now,
      updated: now,
      status: "published",
      work,
      live: structuredClone(work),
      aliases: [],
      sourcePage,
    });
  }
  media(portrait, "Portraits", "Karina Wahyu Sri Utami in a pale pink headscarf and charcoal blazer");
  const alt = "Karina Wahyu in a pale pink headscarf and charcoal blazer";
  media(original, "Portraits", alt);
  add("profile", {
    ...profile,
    fullName: "Karina Wahyu Sri Utami",
    title: profile.name,
    photo: original,
    alt,
    badge: "Statistics · ITS",
    greeting: "Hello, I’m",
    primary: "View My Work",
    primaryUrl: "#projects",
    secondary: "My Experience",
    secondaryUrl: "#experience",
  });
  add("about", {
    title: about.title,
    label: "About Me",
    bio: [about.introduction, about.interests],
    highlights: ["Focus Areas | #expertise", "Workflow | #approach", "Education | #education"],
    cta: "Explore My Journey",
    ctaUrl: "#experience",
  });
  focusAreas.forEach(([title, description], i) =>
    add("expertise", {
      title,
      description,
      icon: ["Chart", "Atom", "Database", "Chat"][i],
      accent: ["#ffe1a5", "#dcc9ff", "#aecffb", "#9feff9"][i],
    }),
  );
  for (const [i, [title, file]] of tools.entries()) {
    const logo = "/logos/" + file + (file === "arcgis" ? ".webp" : ".svg");
    media(logo, "Logos", title);
    add("skills", { title, category: "Tool", logo, featured: i < 8 });
  }
  for (const title of skills.technical) add("skills", { title, category: "Technical" });
  for (const title of skills.interpersonal) add("skills", { title, category: "Interpersonal" });
  for (const p of projects.filter((p) => p.status === "published")) {
    p.gallery.forEach((g) => media(g.src, "Project visuals", g.alt));
    add(
      "projects",
      { ...p, title: p.name, stack: p.stack.join(", ") },
      p.gallery.map((g) => ({ ...g, caption: "" })),
      p.sourcePage,
    );
  }
  for (const group of journey)
    for (const row of group.entries.filter((r) => r.status === "published")) {
      const marks = row.companyMarks?.filter((m) => m.kind === "image") ?? [];
      marks.forEach((m) => media(m.src, "Logos", m.alt));
      if (group.id === "education")
        add("education", {
          title: row.organization,
          major: row.title,
          gpa: row.detail?.split(" · ")[0].replace("GPA ", ""),
          honors: row.detail?.split(" · ")[1],
        });
      else
        add(
          group.id,
          {
            ...row,
            ...dates(row.period),
            logo: marks[0]?.src,
            partnerLogo: marks[1]?.src,
            description: group.id === "organizations" ? row.detail : undefined,
            issuer: row.detail,
          },
          [],
          row.sourcePage,
        );
    }
  for (const [title, role, period] of committees) add("committees", { title, role, period });
  for (const p of publications) {
    const parts = p.period.split(" · ");
    const role = parts.pop();
    const year = parts.join(" · ");
    add("publications", {
      ...p,
      role,
      year,
      [p.identifier.startsWith("DOI") ? "doi" : "isbn"]: p.identifier.slice(p.identifier.indexOf(" ") + 1),
    });
  }
  add("contact", {
    ...profile,
    title: "Have something to discuss?",
    description: "Draft a question about a project, a research idea or a collaboration.",
    visible: true,
  });
  media("/images/karina-social.png", "Website", "Karina Wahyu portfolio");
  add("settings", {
    title: "Karina Wahyu | Portfolio",
    copyright: "© {year} Karina Wahyu",
    meta: "Karina Wahyu’s portfolio of data analytics, statistical forecasting, market intelligence and AI product development.",
    shareImage: "/images/karina-social.png",
    index: true,
    archiveTitle: "Selected & Archived Work",
    archiveIntro:
      "Explore Karina’s dashboards, forecasting studies, spatial analyses and product prototypes.",
    skillsIntro:
      "My project work uses Python, R, Looker Studio and Power BI. I’ve also used Excel and SPSS in professional analysis.",
    workflow: workflow.map((s) => s.join(" | ")),
  });
  return store;
}
