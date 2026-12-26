import { publicEmail } from "../content/contact-email";
import { z } from "zod";
import { fields, projectLinkFields, pairs, single, kinds, categories, type Kind, type Store, type Content } from "./model";
import { httpsUrl, githubUrl, projectUrl, projectGithubUrl } from "../content/schema";
import { siteOrigin } from "../lib/site";
export class InputError extends Error {}
export function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new InputError(message);
}
const short = z.string().trim().max(500);
export const slide = z.strictObject({ src: short, alt: short, caption: z.string().max(1500) });
export const content = z.strictObject({
  fields: z.record(z.string().regex(/^[a-zA-Z]+$/), z.string().trim().max(16000)),
  order: z.number().int().min(0).max(99999),
  gallery: z.array(slide).max(40),
});
export const assetFields = z.object({
  alt: short,
  caption: z.string().trim().max(1500),
  category: z.enum(categories),
});
// Older snapshots and editor submissions may omit links. Only an explicit blank clears a saved URL.
export function fillProjectLinks(data: Content, previous?: Content) {
  for (const [key] of projectLinkFields) data.fields[key] ??= previous?.fields[key] ?? "";
}
const entry = z.object({
  id: short,
  kind: z.enum(kinds),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
  status: z.enum(["published", "archived", "draft"]),
  work: content,
  live: content.nullable(),
  aliases: z.array(short),
  sourcePage: z.number().int().optional(),
}).transform(item => {
  if (item.kind === "projects") {
    fillProjectLinks(item.work);
    if (item.live) fillProjectLinks(item.live);
  }
  return item;
});
export const snapshot = z.object({
  version: z.literal(1),
  revision: z.number().int(),
  entries: z.array(entry),
  media: z.array(
    assetFields.extend({
      id: short,
      src: short,
      name: short,
      type: short,
      size: z.number(),
      original: z.boolean().optional(),
      bucket: short.optional(),
      created: z.iso.datetime(),
      updated: z.iso.datetime(),
    }),
  ),
});
const href = (s: string) =>
  httpsUrl.safeParse(s).success || /^(?:#[a-z][\w-]*|\/(?:projects(?:\/[\w-]+)?)?(?:#[\w-]+)?)$/.test(s);
export function validate(store: Store, k: Kind, data: Content, publish: boolean, id?: string) {
  const f = data.fields;
  if (k === "contact")
    ensure(f.email === publicEmail, "The public portfolio address is fixed. Reload the editor.");
  const defs = fields(k);
  ensure(
    Object.keys(f).every((key) => defs.some((d) => d[0] === key)),
    "Unknown field.",
  );
  function asset(src: string, format: string) {
    const a = store.media.find((a) => a.src === src);
    ensure(
      a && (format === "file" || (format === "document") === (a.type === "application/pdf")),
      "Select a compatible asset from the library.",
    );
  }
  for (const [key, label, type, required] of defs) {
    const value = f[key];
    ensure(typeof value === "string", "Missing field " + label);
    if (!value) {
      ensure(!required || (!publish && key !== "title" && key !== "slug"), label + " is required.");
      continue;
    }
    const msg = "Check " + label.toLowerCase() + ".";
    if (type !== "area" && type !== "links") ensure(value.length <= 500, msg);
    if (Array.isArray(type)) ensure(type.includes(value), msg);
    if (type === "url" || type === "github") {
      const schema = k === "projects"
        ? (type === "github" ? projectGithubUrl : projectUrl)
        : (type === "github" ? githubUrl : httpsUrl);
      const expected = k === "projects" ? "HTTP or HTTPS" : "HTTPS";
      ensure(schema.safeParse(value).success, label + " must be a valid " + expected + " URL.");
    }
    if (type === "email") ensure(z.email().safeParse(value).success, msg);
    if (type === "link") ensure(href(value), msg);
    if (type === "links")
      ensure(
        pairs(value).every(
          ([name, url, ...tail]) =>
            name && url && !tail.length && (k === "contact" ? httpsUrl.safeParse(url).success : href(url)),
        ),
        "Use one label | destination per line.",
      );
    if (type === "month") ensure(z.iso.date().safeParse(value + "-01").success, msg);
    if (type === "date") ensure(z.iso.date().safeParse(value).success, msg);
    if (type === "check") ensure(value === "yes", msg);
    if (type === "range")
      ensure(
        /^\d+$/.test(value) && +value >= (key === "zoom" ? 50 : 0) && +value <= (key === "zoom" ? 250 : 100),
        msg,
      );
    if (type === "number") ensure(/^\d+(\.\d+)?$/.test(value), msg);
    if (type === "color") ensure(/^#[a-f\d]{6}$/i.test(value), msg);
    if (type === "slug")
      ensure(
        /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length < 120,
        "Use a lowercase slug with hyphens.",
      );
    if (type === "document" || type === "image" || type === "file") asset(value, type);
  }
  if (f.canonical) {
    try {
      siteOrigin(f.canonical);
    } catch {
      throw new InputError("Enter a public HTTPS origin without a path.");
    }
  }
  if (f.workflow)
    ensure(
      pairs(f.workflow).every(([a, b, ...tail]) => a && b && !tail.length),
      "Use one step | detail per line.",
    );
  ensure(
    !(f.ongoing && f.end) &&
      !(f.start && f.end && f.end < f.start) &&
      !(f.issue && f.expires && f.expires < f.issue),
    "Check the date range.",
  );
  if (f.gpa && f.scale) ensure(+f.gpa <= +f.scale, "GPA exceeds scale.");
  if (single(k) && publish)
    for (const key of ["primary", "secondary", "cta"])
      ensure(Boolean(f[key]) === Boolean(f[key + "Url"]), "Provide both CTA label and destination.");
  if (k === "projects") {
    ensure(
      !store.entries.some(
        (e) =>
          e.kind === k &&
          e.id !== id &&
          [e.live?.fields.slug, e.work.fields.slug, ...e.aliases].includes(f.slug),
      ),
      "That project URL is already in use.",
    );
    if (publish)
      ensure(
        data.gallery.length && f.stack.split(",").some((v) => v.trim()),
        "Add a cover image and technology stack.",
      );
    for (const g of data.gallery) {
      asset(g.src, "image");
      ensure(g.alt || !publish, "Add alt text for every project image.");
    }
  } else ensure(!data.gallery.length, "Only projects have galleries.");
}
