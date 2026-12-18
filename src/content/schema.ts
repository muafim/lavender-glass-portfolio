import { z } from "zod";

export const publication = z.enum(["draft", "preview", "published"]);
export const text = z.string().trim().min(1);
const safeLink = (value:string) => {
  try {
    const url = new URL(value);
    return !url.username && !url.password && !/[\r\n\\]/.test(value);
  } catch { return false; }
};
export const httpsUrl = z.url({ protocol: /^https$/ }).refine(safeLink);
export const githubUrl = z.url({ protocol: /^https$/, hostname: /^(www\.)?github\.com$/ }).refine(safeLink).refine(url => new URL(url).pathname.length > 1);
export const profileSchema = z.object({
  status: publication,
  name: text, role: text, bio: text,
  cv: z.string().regex(/^\/documents\/[a-zA-Z0-9_-]+\.pdf$/).nullable(),
  github: githubUrl.nullable(),
  instagram: z.url({ protocol: /^https$/, hostname: /^(www\.)?instagram\.com$/ }).refine(safeLink).optional(),
  linkedin: z.url({ protocol: /^https$/, hostname: /^(www\.)?linkedin\.com$/ })
    .refine(safeLink).refine(url => /^\/in\/[^/]+/.test(new URL(url).pathname)).nullable(),
  email: z.email().nullable(),
});
export const timelineEntry = z.object({
  status: publication, title: text, detail: text, url: httpsUrl.optional(),
  start: z.iso.date().optional(), period: text.optional(), organization: text.optional(), sourcePage: z.number().int().positive().optional(), end: z.iso.date().optional(), ongoing: z.boolean().optional(),
  expires: z.iso.date().optional(),
}).refine(e => (!e.end || (e.start && e.end >= e.start)) && (!e.expires || (e.start && e.expires >= e.start)) && !(e.ongoing && e.end), "Invalid timeline dates");

const media = z.object({ src: z.string().regex(/^\/images\/[\w/-]+\.(png|webp|jpg|avif|svg)$/), alt: text });
export const projectSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  status: publication, name: text, studyTitle: text.optional(), category: text, summary: text, featured: z.boolean(),
  role: text.optional(), period: text.optional(), stack: z.array(text).min(1),
  gallery: z.array(media).min(1), overview: text, problem: text, objectives: text,
  methodology: text, implementation: text.optional(), results: text, limitations: text.optional(), lessons: text.optional(),
  sourcePage: z.number().int().positive(),
  github: githubUrl.optional(), demo: httpsUrl.optional(),
}).refine(item => item.status !== "published" || !item.gallery.some(image => image.src.startsWith("/images/preview/")),
  "Replace preview artwork before publishing");
export const collection = z.array(projectSchema).refine(
  items => new Set(items.map(item => item.slug)).size === items.length, "Project slugs must be unique"
);
export type Project = z.infer<typeof projectSchema>;
export type ProjectCard = Pick<Project, "slug"|"name"|"category"|"summary"|"stack"|"status"> & { cover: Project["gallery"][number] };
export function visible(status: z.infer<typeof publication>, preview: boolean) {
  return status === "published" || (preview && status === "preview");
}
