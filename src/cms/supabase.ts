import { z } from "zod";
import type { Client } from "./client";
import { assetBucket, objectKey, tables, migrationRows, sections } from "./export";
import { blank, mediaKeys, kinds, single, type Entry, type Store, type Asset, type Content } from "./model";
import { snapshot, ensure, validate } from "./validation";
import type { Json } from "./database.types";

const id = z.string().regex(/^[a-zA-Z0-9_-]+$/);
const row = z.object({
  id,
  status: z.enum(["published", "draft", "archived"]),
  fields: z.record(z.string(), z.unknown()),
  display_order: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
  project_id: id.optional(),
  profile_id: id.optional(),
  organization_id: id.optional(),
  asset_id: id.optional(),
});
const iso = (s: string) => new Date(s).toISOString();
const url = (asset: string) => "/api/media/" + id.parse(asset);
const state = z.object({
  order: z.array(id).default([]),
  media: z.array(id).default([]),
  details: z
    .record(id, z.object({ page: z.number().optional(), aliases: z.array(z.string()), position: z.number() }))
    .default({}),
});

export function encode(store: Store) {
  const private_state = {
    order: store.entries.map((e) => e.id),
    media: store.media.map((a) => a.id),
    details: Object.fromEntries(
      store.entries.map((e) => [e.id, { page: e.sourcePage, aliases: e.aliases, position: e.work.order }]),
    ),
  };
  return { ...migrationRows(store, true), private_state } as Json;
}
export type Edit = { id: string; action: string; order?: number };

// Only use after mutate() validates the command. Build the expected child keys
// from the editor model independently of the serialized relational batches.
export function encodeEdit(store: Store, edit: Edit): Json {
  const entry = store.entries.find((e) => e.id === edit.id);
  ensure(entry, "Missing edit target.");
  const children: string[] = [];
  const expectVersion = (version: Content, status: string) => {
    const key = (table: string, id = entry.id) => children.push([table, status, id].join(":"));
    if (entry.kind === "profile") key("hero_settings");
    if (entry.kind === "organizations") key("organization_roles");
    if (entry.kind === "projects") {
      for (const name of sections)
        if (version.fields[name]) key("project_sections", entry.id + "-" + name);
      version.gallery.forEach((_, i) => key("project_media", entry.id + "-" + i));
      if (status === "published")
        for (const slug of entry.aliases) key("project_redirects", slug);
    }
  };
  if (entry.live) expectVersion(entry.live, "published");
  if (entry.status !== "published") expectVersion(entry.work, entry.status);
  return {
    ...(encode(store) as Record<string, Json>),
    intent: {
      id: entry.id,
      module: tables[entry.kind],
      action: edit.action === "duplicate" ? "draft" : edit.action,
      position: edit.order ?? entry.work.order,
      children,
    },
  };
}

export function decode(payload: unknown, editing: boolean): Store {
  const batches = z.record(z.string(), z.unknown()).parse(payload);
  const info = state.parse(editing ? (batches.private_state ?? {}) : {});
  const entries: Entry[] = [];
  const publishedLogoText: Record<string, string> = {};
  const media = editing
    ? z
        .array(
          z.object({
            id,
            filename: z.string(),
            bucket: z.string(),
            category: z.string(),
            mime: z.string(),
            bytes: z.number(),
            alt: z.string(),
            caption: z.string(),
            original: z.boolean(),
            created_at: z.string(),
            updated_at: z.string(),
          }),
        )
        .parse(batches.media_assets)
        .map((a) => ({
          id: a.id,
          src: url(a.id),
          name: a.filename,
          type: a.mime,
          bucket: a.bucket,
          category: a.category,
          alt: a.alt,
          caption: a.caption,
          size: a.bytes,
          original: a.original,
          created: iso(a.created_at),
          updated: iso(a.updated_at),
        }))
    : [];
  const rows = (table: string) =>
    z
      .array(row)
      .parse(batches[table] ?? [])
      .filter((r) => editing || r.status === "published");
  const hero = rows("hero_settings"),
    roles = rows("organization_roles"),
    slides = rows("project_media"),
    sections = rows("project_sections"),
    aliases = rows("project_redirects");
  for (const kind of kinds) {
    const parents = rows(tables[kind]);
    if (kind === "skills") parents.push(...rows("tools"));
    for (const r of parents) {
      const detail = info.details[r.id];
      const status = r.status;
      const c: Content = blank(kind, r.display_order);
      const fields = { ...r.fields };
      const page = fields.sourcePage;
      delete fields.sourcePage;
      if (kind === "experience") {
        for (const key of ["logo", "partnerLogo"]) {
          const label = fields[key + "Alt"];
          if (!editing && fields[key] && typeof label === "string")
            publishedLogoText[url(id.parse(fields[key]))] = label;
          delete fields[key + "Alt"];
        }
      }
      if (kind === "profile")
        Object.assign(fields, hero.find((h) => h.profile_id === r.id && h.status === status)?.fields);
      if (kind === "organizations")
        Object.assign(fields, roles.find((h) => h.organization_id === r.id && h.status === status)?.fields);
      if (kind === "projects") {
        for (const v of sections.filter((v) => v.project_id === r.id && v.status === status))
          fields[String(v.fields.key)] = v.fields.body;
        c.gallery = slides
          .filter((v) => v.project_id === r.id && v.status === status)
          .sort((a, b) => a.display_order - b.display_order)
          .map((v) => ({
            src: url(v.asset_id!),
            alt: String(v.fields.alt),
            caption: String(v.fields.caption ?? ""),
          }));
      }
      Object.assign(c.fields, fields);
      for (const key of mediaKeys(kind)) if (c.fields[key]) c.fields[key] = url(c.fields[key]);
      let entry = entries.find((e) => e.id === r.id);
      if (!entry) {
        entry = {
          id: r.id,
          kind,
          status,
          work: structuredClone(c),
          live: null,
          created: iso(r.created_at),
          updated: iso(r.updated_at),
          sourcePage: detail?.page ?? (typeof page === "number" ? page : undefined),
          aliases: detail?.aliases ?? aliases.filter((a) => a.project_id === r.id).map((a) => a.id),
        };
        entries.push(entry);
      }
      if (status === "published") entry.live = c;
      else {
        entry.work = c;
        entry.status = status;
      }
      if (detail) entry.work.order = detail.position;
    }
  }
  // A hidden contact section produces no anonymous row or contact data.
  if (!editing && !entries.some((e) => e.kind === "contact")) {
    const empty = blank("contact", 1);
    entries.push({
      id: "hidden",
      kind: "contact",
      work: empty,
      live: empty,
      status: "published",
      created: iso("1970-01-01"),
      updated: iso("1970-01-01"),
      aliases: [],
    });
  }
  if (editing) {
    entries.sort((a, b) => info.order.indexOf(a.id) - info.order.indexOf(b.id));
    media.sort((a, b) => info.media.indexOf(a.id) - info.media.indexOf(b.id));
  }
  const store = snapshot.parse({ version: 1, revision: editing ? batches.revision : 0, entries, media });
  if (entries.length > 0)
    for (const k of kinds.filter(single))
      ensure(
        entries.filter((e) => e.kind === k && e.live).length === 1,
        "Portfolio needs a complete initial import.",
      );
  if (editing)
    for (const e of store.entries) {
      validate(store, e.kind, e.work, e.status === "published", e.id);
      if (e.live) validate(store, e.kind, e.live, true, e.id);
    }
  return editing ? store : { ...store, publishedLogoText };
}

export async function isAdmin(client: Client) {
  const { data, error } = await client.rpc("portfolio_is_admin");
  return !error && data === true;
}
export class SupabaseRepository {
  constructor(readonly client: Client) {}
  async load(editing = false) {
    const { data, error } = await this.client.rpc("portfolio_read", { editing });
    if (error || !data) throw Error("Portfolio read unavailable.");
    return decode(data, editing);
  }
  async save(store: Store, importing = false, edit?: Edit) {
    const { data, error } = await this.client.rpc("portfolio_commit", {
      expected: store.revision,
      batches: !importing && edit ? encodeEdit(store, edit) : encode(store),
      importing,
    });
    ensure(error?.code !== "40001", "Another edit was saved. Reload before saving again.");
    if (error || data !== store.revision + 1) throw Error("Content transaction failed.");
    store.revision = data;
  }
  async put(a: Asset, body: Uint8Array) {
    const { error } = await this.client.storage
      .from(assetBucket(a))
      .upload(objectKey(a), body, { upsert: false, contentType: a.type, cacheControl: "0" });
    if (error) throw Error("Media transfer failed.");
  }
  async remove(a: Asset) {
    const { error, data } = await this.client.storage.from(assetBucket(a)).remove([objectKey(a)]);
    return !error && !!data?.length;
  }
  async read(id: string) {
    const { data, error } = await this.client.rpc("portfolio_asset", { asset: id });
    if (error || !data) return;
    const path = z
      .object({
        bucket: z.string(),
        object_key: z.string(),
        mime: z.enum(["image/png", "image/jpeg", "image/webp", "application/pdf"]),
      })
      .parse(data);
    const file = await this.client.storage.from(path.bucket).download(path.object_key);
    if (file.error || !file.data) return;
    return { body: new Uint8Array(await file.data.arrayBuffer()), type: path.mime };
  }
}
