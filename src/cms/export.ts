import type { Store, Kind, Content, Asset } from "./model";
import { mediaKeys, projectSectionKeys } from "./model";
import { validate } from "./validation";

export const tables: Record<Kind, string> = {
  profile: "profiles",
  about: "about_sections",
  expertise: "expertise",
  skills: "skills",
  projects: "projects",
  experience: "work_experiences",
  education: "education",
  organizations: "organizations",
  committees: "committees",
  certifications: "certifications",
  publications: "publications",
  contact: "contact_settings",
  settings: "site_settings",
};
export const buckets: Record<Asset["category"], string> = {
  Portraits: "profile-images",
  "Project visuals": "project-images",
  Logos: "company-logos",
  Credentials: "credentials",
  Website: "website-assets",
};
export const sections = projectSectionKeys;
export const assetBucket = (a: Asset) =>
  a.bucket ?? (a.type === "application/pdf" ? "credentials" : buckets[a.category]);
export function objectKey(a: Asset) {
  const extension = (
    { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" } as Record<
      string,
      string
    >
  )[a.type];
  if (!extension || !/^[-_a-zA-Z0-9]+$/.test(a.id)) throw Error("Invalid object path");
  return "files/" + a.id + "." + extension;
}
// Ordered batches. Insert parents first in a transaction. Media bytes travel separately.
export function migrationRows(store: Store, remote = false) {
  const batches: Record<string, object[]> = {};
  const emit = (table: string, row: object) => (batches[table] ??= []).push(row);
  const asset = (src: string) => store.media.find((m) => m.src === src)!.id;
  for (const m of store.media)
    emit("media_assets", {
      id: m.id,
      bucket: assetBucket(m),
      ...(remote ? { filename: m.name, category: m.category, original: !!m.original } : {}),
      object_key: remote ? objectKey(m) : m.src.startsWith("/api/media/") ? m.id : m.src.slice(1),
      mime: m.type,
      bytes: m.size,
      alt: m.alt,
      caption: m.caption,
      created_at: m.created,
      updated_at: m.updated,
    });
  for (const e of store.entries) {
    function revision(content: Content, status: string) {
      const live = status === "published";
      validate(store, e.kind, content, live, e.id);
      const row = {
        id: e.id,
        status,
        display_order: content.order,
        created_at: e.created,
        updated_at: e.updated,
      };
      const f = { ...content.fields };
      for (const key of mediaKeys(e.kind)) if (f[key]) f[key] = asset(f[key]);
      // Include only the accessible labels displayed alongside the published employer marks.
      if (remote && live && e.kind === "experience") {
        for (const key of ["logo", "partnerLogo"]) {
          if (f[key]) f[key + "Alt"] = store.media.find((a) => a.id === f[key])!.alt;
        }
      }
      if (e.kind === "projects") {
        const fields = { ...f, sourcePage: e.sourcePage } as Record<string, unknown>;
        for (const k of sections) delete fields[k];
        emit("projects", { ...row, fields });
        for (const [i, key] of sections.entries())
          if (f[key])
            emit("project_sections", {
              ...row,
              id: e.id + "-" + key,
              project_id: e.id,
              display_order: i,
              fields: { key, body: f[key] },
            });
        for (const [i, g] of content.gallery.entries())
          emit("project_media", {
            ...row,
            id: e.id + "-" + i,
            project_id: e.id,
            asset_id: asset(g.src),
            display_order: i,
            fields: { alt: g.alt, caption: g.caption },
          });
        if (live)
          for (const slug of e.aliases)
            emit("project_redirects", { ...row, id: slug, project_id: e.id, fields: { slug } });
      } else if (e.kind === "profile") {
        const { fullName, title, role, ...hero } = f;
        emit("profiles", { ...row, fields: { fullName, title, role } });
        emit("hero_settings", { ...row, profile_id: e.id, fields: hero });
      } else if (e.kind === "organizations") {
        const { organization, logo, ...role } = f;
        emit("organizations", { ...row, fields: { organization, logo } });
        emit("organization_roles", { ...row, organization_id: e.id, fields: role });
      } else {
        const table = e.kind === "skills" && f.category === "Tool" ? "tools" : tables[e.kind];
        emit(table, { ...row, fields: !remote && e.kind === "contact" && live && !f.visible ? {} : f });
      }
    }
    if (e.live) revision(e.live, "published");
    if (e.status !== "published") revision(e.work, e.status);
  }
  return batches;
}
