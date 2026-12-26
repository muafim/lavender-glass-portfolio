// Shared field definitions contain no seed data or server dependencies.
export type Field = readonly [
  string,
  string,
  (
    | "text"
    | "area"
    | "url"
    | "link"
    | "email"
    | "image"
    | "document"
    | "file"
    | "check"
    | "month"
    | "date"
    | "number"
    | "range"
    | "color"
    | "slug"
    | "github"
    | "links"
    | readonly string[]
  )?,
  boolean?,
];
export const projectLinkFields = [
  ["github", "GitHub Repository URL", "github"],
  ["documentUrl", "Project Document URL", "url"],
  ["presentationUrl", "Presentation / PPT URL", "url"],
  ["demo", "Live Demo URL", "url"],
] as const satisfies readonly Field[];
const dates: Field[] = [
  ["start", "Start date", "month"],
  ["end", "End date", "month"],
  ["ongoing", "Currently working here", "check"],
];
const impact: Field[] = [
  ["responsibilities", "Responsibilities · one per line", "area"],
  ["achievements", "Achievements · one per line", "area"],
];
const name = (label: string): Field => ["title", label, "text", true];
const desc: Field = ["description", "Description", "area"];
const logo: Field = ["logo", "Logo", "image"];
export const sections = {
  profile: [
    "Profile & Hero",
    "Profile & Hero Editor",
    [
      ["fullName", "Full name", "text", true],
      name("Display name"),
      ["role", "Professional title", "text", true],
      ["greeting", "Greeting"],
      ["bio", "Tagline", "area"],
      desc,
      ["badge", "Education badge"],
      ["photo", "Profile photograph", "image", true],
      ["alt", "Image alt text", "text", true],
      ["x", "Horizontal focal point", "range"],
      ["y", "Vertical focal point", "range"],
      ["zoom", "Crop zoom", "range"],
      ["primary", "Primary CTA label"],
      ["primaryUrl", "Primary destination", "link"],
      ["secondary", "Secondary CTA label"],
      ["secondaryUrl", "Secondary destination", "link"],
    ],
  ],
  about: [
    "About Me",
    "About Me Editor",
    [
      name("Section heading"),
      ["label", "Section label"],
      ["bio", "Biography · one paragraph per line", "area", true],
      ["highlights", "Highlight cards · Label | destination per line", "links"],
      ["cta", "CTA text"],
      ["ctaUrl", "CTA destination", "link"],
      ["location", "Location"],
      ["school", "Alma mater"],
      ["languages", "Languages"],
      ["cv", "Public CV · PDF", "document"],
    ],
  ],
  expertise: [
    "Expertise",
    "Expertise Manager",
    [
      name("Title"),
      desc,
      ["icon", "Glass icon", ["Chart", "Atom", "Database", "Chat"]],
      ["accent", "Accent", "color"],
    ],
  ],
  skills: [
    "Skills & Tools",
    "Skills & Tools Manager",
    [
      name("Name"),
      ["category", "Category", ["Technical", "Interpersonal", "Tool"], true],
      logo,
      ["featured", "Featured", "check"],
    ],
  ],
  projects: [
    "Projects",
    "Projects List",
    [
      name("Project title"),
      ["slug", "URL slug", "slug", true],
      ["category", "Category", "text", true],
      ["period", "Date or period"],
      ["summary", "Summary", "area", true],
      ["stack", "Technologies · comma separated", "text", true],
      ["featured", "Featured", "check"],
      ["role", "Role"],
      ["overview", "Overview", "area", true],
      ["problem", "Problem statement", "area"],
      ["objectives", "Objectives", "area"],
      ["methodology", "Methodology", "area"],
      ["implementation", "Implementation", "area"],
      ["results", "Results & evaluation", "area"],
      ["limitations", "Limitations", "area"],
      ["lessons", "Lessons learned", "area"],
      ["seoTitle", "SEO title"],
      ["seoDescription", "Meta description", "area"],
      ...projectLinkFields,
    ],
  ],
  experience: [
    "Work Experience",
    "Work Experience List",
    [
      ["organization", "Company name", "text", true],
      name("Job title"),
      logo,
      ["partnerLogo", "Partner logo", "image"],
      ["team", "Department"],
      ["location", "Location"],
      ["employmentType", "Employment type"],
      ...dates,
      ["projectLabel", "Project label", ["Project", "Subject"]],
      ["project", "Project or subject"],
      ...impact,
      ["stack", "Related technologies"],
    ],
  ],
  education: [
    "Education",
    "Education List",
    [
      name("Institution"),
      logo,
      ["degree", "Degree"],
      ["major", "Major"],
      ...dates.slice(0, 2),
      ["gpa", "GPA", "number"],
      ["scale", "GPA scale", "number"],
      ["honors", "Honors"],
      ["coursework", "Relevant coursework", "area"],
      ["thesis", "Thesis title"],
      ["url", "Thesis URL", "url"],
      desc,
    ],
  ],
  organizations: [
    "Organizations",
    "Organizations List",
    [
      ["organization", "Organization", "text", true],
      name("Position"),
      logo,
      ...dates.slice(0, 2),
      desc,
      ...impact,
    ],
  ],
  committees: [
    "Committees & Events",
    "Committees & Events",
    [name("Event name"), ["role", "Role"], ["organization", "Organization"], ["period", "Date"], desc],
  ],
  certifications: [
    "Certifications",
    "Certifications List",
    [
      name("Certification title"),
      ["issuer", "Issuer"],
      ["issue", "Issue date", "date"],
      ["expires", "Expiration date", "date"],
      ["credential", "Credential ID"],
      ["url", "Credential URL", "url"],
      ["document", "Credential PDF or image", "file"],
      desc,
    ],
  ],
  publications: [
    "Publications",
    "Publications List",
    [
      name("Publication title"),
      ["authors", "Authors"],
      ["role", "Role"],
      ["type", "Type"],
      ["year", "Year"],
      ["venue", "Publisher or conference"],
      ["doi", "DOI"],
      ["isbn", "ISBN"],
      ["url", "External URL", "url"],
      ["label", "Link label"],
      ["cover", "Cover image", "image"],
      ["abstract", "Abstract", "area"],
    ],
  ],
  contact: [
    "Contact & Social Links",
    "Contact & Social Links",
    [
      name("Contact heading"),
      desc,
      ["email", "Public contact email", "email"],
      ["linkedin", "LinkedIn URL", "url"],
      ["instagram", "Instagram URL", "url"],
      ["github", "GitHub URL", "github"],
      ["links", "Professional links · Label | HTTPS URL per line", "links"],
      ["visible", "Show contact and social links", "check"],
    ],
  ],
  settings: [
    "SEO & Settings",
    "SEO & Website Settings",
    [
      name("Website name"),
      logo,
      ["favicon", "Favicon", "image"],
      ["footer", "Footer text"],
      ["copyright", "Copyright · use {year} for the current year"],
      ["seoTitle", "SEO title"],
      ["meta", "Meta description", "area"],
      ["canonical", "Canonical HTTPS origin", "url"],
      ["shareImage", "Open Graph image", "image"],
      ["shareTitle", "Social sharing title"],
      ["shareDescription", "Social description", "area"],
      ["index", "Allow search indexing on production", "check"],
      ["archiveTitle", "Project archive heading"],
      ["archiveIntro", "Archive introduction", "area"],
      ["skillsIntro", "Skills introduction", "area"],
      ["workflow", "Workflow · Step | detail per line", "area"],
    ],
  ],
} as const satisfies Record<string, readonly [string, string, readonly Field[]]>;
export type Kind = keyof typeof sections;
export const kinds = Object.keys(sections) as Kind[];
export const single = (k: Kind) => ["profile", "about", "contact", "settings"].includes(k);
export const fields = (k: Kind): readonly Field[] => sections[k][2];
export const singular = (k: Kind) =>
  (
    ({
      projects: "Project",
      experience: "Experience",
      education: "Education",
      organizations: "Organization",
      certifications: "Certification",
      committees: "Event",
      publications: "Publication",
      skills: "Skill",
      expertise: "Expertise Area",
    }) as Partial<Record<Kind, string>>
  )[k] ?? sections[k][0];
export type Slide = { src: string; alt: string; caption: string };
export type Content = { fields: Record<string, string>; gallery: Slide[]; order: number };
export const projectSectionKeys = [
  "overview", "problem", "objectives", "methodology", "implementation", "results", "limitations", "lessons",
];
// Gallery row IDs are positional. Compare asset occurrences so a move is
// harmless and replacing or dropping one of two copies still needs approval.
export function missingGalleryImages(previous: Slide[], next: Slide[]) {
  const remaining = next.map((s) => s.src);
  const missing: string[] = [];
  for (const { src } of previous) {
    const index = remaining.indexOf(src);
    if (index < 0) missing.push(src);
    else remaining.splice(index, 1);
  }
  return missing;
}
export type Entry = {
  id: string;
  kind: Kind;
  created: string;
  updated: string;
  status: "published" | "draft" | "archived";
  work: Content;
  live: Content | null;
  sourcePage?: number;
  aliases: string[];
};
export const categories = ["Portraits", "Project visuals", "Logos", "Credentials", "Website"] as const;
export type Asset = {
  id: string;
  src: string;
  name: string;
  alt: string;
  caption: string;
  category: (typeof categories)[number];
  type: string;
  size: number;
  created: string;
  updated: string;
  original?: boolean;
  bucket?: string;
};
export type Store = {
  version: 1;
  revision: number;
  entries: Entry[];
  media: Asset[];
  publishedLogoText?: Record<string, string>;
};
export const portrait = "/api/media/studio";
export const original = "/images/hero/karina-wahyu.png";
export const lines = (v?: string) =>
  (v ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
export function pairs(s: string) {
  return lines(s).map((l) => l.split("|").map((s) => s.trim()));
}
export const urlFor = (k: Kind, id?: string) => "/admin/" + k + (id && !single(k) ? "/" + id + "/edit" : "");
export function blank(kind: Kind, order: number): Content {
  return {
    order,
    gallery: [],
    fields: Object.fromEntries(
      fields(kind).map(([key, , type]) => [
        key,
        Array.isArray(type)
          ? type[0]
          : type === "range"
            ? key === "zoom"
              ? "100"
              : "50"
            : type === "color"
              ? "#dcc9ff"
              : "",
      ]),
    ),
  };
}
export const mediaKeys = (k: Kind) =>
  fields(k)
    .filter(([, , type]) => ["file", "document", "image"].includes(String(type)))
    .map(([key]) => key);
export function uses(kind: Kind, data: Content, src: string) {
  return mediaKeys(kind).some((key) => data.fields[key] === src) || data.gallery.some((g) => g.src === src);
}
export function usage(entries: Entry[], src: string) {
  return entries.filter((e) => uses(e.kind, e.work, src) || (e.live && uses(e.kind, e.live, src)));
}
export function sorted(entries: Entry[], kind: Kind) {
  return entries.filter((e) => e.kind === kind).sort((a, b) => a.work.order - b.work.order);
}
