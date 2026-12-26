import { setPublicDestination } from "./contact";
import { administrator, administrators } from "./administrators";
import { mkdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { seed } from "./seed";
import { kinds, mediaKeys, missingGalleryImages, projectSectionKeys, single, usage, uses, portrait, type Store, type Asset, type Entry } from "./model";
import { assetFields, content, ensure, fillProjectLinks, snapshot, validate } from "./validation";

import { backend } from "./backend";
export const local = process.env.NODE_ENV === "development" && !process.env.VERCEL && backend() === "sqlite";
export const folder = () =>
  join(process.cwd(), ".cms" + (process.env.CMS_INSTANCE?.match(/^[a-z0-9]+$/i)?.[0] ?? ""));
let db: DatabaseSync | undefined;
export function database() {
  if (!local) throw Error("Local CMS disabled.");
  if (db) return db;
  mkdirSync(folder(), { recursive: true, mode: 0o700 });
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");
  const sql = new DatabaseSync(join(folder(), "portfolio.sqlite"));
  sql.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS site (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL, revision INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, body BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS account (id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, password TEXT, recovery TEXT, until INTEGER);
 CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER, account_id INTEGER REFERENCES account(id));
 CREATE TABLE IF NOT EXISTS attempts (time INTEGER, scope TEXT); `);
  if (
    !sql
      .prepare("PRAGMA table_info(attempts)")
      .all()
      .some((column) => column.name === "scope")
  ) {
    sql.exec("ALTER TABLE attempts ADD COLUMN scope TEXT");
  }
  sql.exec(
    "CREATE TABLE IF NOT EXISTS audit_log(revision INTEGER PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,at TEXT DEFAULT CURRENT_TIMESTAMP)",
  );
  if (
    String(sql.prepare("select sql from sqlite_master where name='account'").get()?.sql).includes(
      "CHECK(id=1)",
    )
  ) {
    sql.exec("BEGIN IMMEDIATE");
    try {
      // Preserve the existing local login in place. Invalidate single-user sessions.
      sql.exec(`CREATE TABLE account_next(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, password TEXT, recovery TEXT, until INTEGER);
      INSERT INTO account_next(id,email,name,password) SELECT id,lower(email),name,password FROM account;
      DROP TABLE sessions;
      DROP TABLE account;
      ALTER TABLE account_next RENAME TO account;
      CREATE TABLE sessions(digest TEXT PRIMARY KEY,expires INTEGER,account_id INTEGER REFERENCES account(id));`);
      for (const a of sql.prepare("SELECT id,email FROM account").all()) {
        const identity = administrator(String(a.email));
        if (identity) sql.prepare("UPDATE account SET name=? WHERE id=?").run(identity.name, a.id);
      }
      const row = sql.prepare("SELECT data,revision FROM site WHERE id=1").get();
      if (row) {
        const data = snapshot.parse(JSON.parse(String(row.data)));
        if (setPublicDestination(data)) {
          data.revision = Number(row.revision) + 1;
          sql
            .prepare("UPDATE site SET data=?,revision=? WHERE id=1")
            .run(JSON.stringify(data), data.revision);
          sql
            .prepare("INSERT INTO audit_log(revision,actor,action,target) VALUES (?,?,?,?)")
            .run(data.revision, "system", "migrate-destination", "contact");
        }
      }
      sql.exec("COMMIT");
    } catch (error) {
      sql.exec("ROLLBACK");
      sql.close();
      throw error;
    }
  }
  // Reserve both local identities without creating a known password for either one.
  for (const identity of administrators) {
    sql
      .prepare(
        "INSERT INTO account(email,name) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM account WHERE lower(email)=?)",
      )
      .run(identity.email, identity.name, identity.email);
  }
  if (!sql.prepare("SELECT id FROM site").get()) {
    const data = seed();
    const source = join(process.cwd(), "karina-cms-design", "WhatsApp Image 2026-12-22 at 10.39.20 AM.webp");
    for (const m of data.media) {
      const path = m.src === portrait ? source : join(process.cwd(), "public", m.src);
      if (existsSync(path)) m.size = statSync(path).size;
    }
    sql.exec("BEGIN IMMEDIATE");
    try {
      if (existsSync(source))
        sql.prepare("INSERT OR IGNORE INTO files VALUES (?,?)").run("studio", readFileSync(source));
      else data.media = data.media.filter((m) => m.src !== portrait);
      sql.prepare("INSERT OR IGNORE INTO site VALUES(1,?,0)").run(JSON.stringify(data));
      sql.exec("COMMIT");
    } catch (err) {
      sql.exec("ROLLBACK");
      throw err;
    }
  }
  db = sql;
  return db;
}
export interface Repository {
  load(): Store;
  save(
    store: Store,
    file?: { id: string; body: Uint8Array },
    remove?: string,
    audit?: { actor: string; action: string; target: string },
  ): void;
  read(id: string): Uint8Array | undefined;
}
export const repository: Repository = {
  load() {
    if (!local) {
      if (backend() !== "source") throw Error("Local repository unavailable.");
      return seed();
    }
    const row = database().prepare("SELECT data FROM site").get()!;
    return snapshot.parse(JSON.parse(row.data as string));
  },
  save(store, file, remove, audit) {
    const sql = database();
    sql.exec("BEGIN IMMEDIATE");
    try {
      const result = sql
        .prepare("UPDATE site SET data=?,revision=revision+1 WHERE revision=?")
        .run(JSON.stringify({ ...store, revision: store.revision + 1 }), store.revision);
      ensure(result.changes === 1, "Another edit was saved. Reload before saving again.");
      if (audit)
        sql
          .prepare("INSERT INTO audit_log(revision,actor,action,target) VALUES (?,?,?,?)")
          .run(store.revision + 1, audit.actor, audit.action, audit.target);
      if (file) sql.prepare("INSERT INTO files VALUES (?,?)").run(file.id, file.body);
      if (remove) sql.prepare("DELETE FROM files WHERE id=?").run(remove);
      sql.exec("COMMIT");
      store.revision++;
    } catch (error) {
      sql.exec("ROLLBACK");
      throw error;
    }
  },
  read(id) {
    return database().prepare("SELECT body FROM files WHERE id=?").get(id)?.body as Uint8Array | undefined;
  },
};
const command = z.strictObject({
  action: z.enum(["draft", "publish", "archive", "duplicate", "delete", "metadata", "remove"]),
  revision: z.number().int(),
  kind: z.enum(kinds).optional(),
  id: z.string().optional(),
  data: content.optional(),
  removeChildren: z.strictObject({
    gallery: z.array(z.string().max(500)).max(40),
    sections: z.array(z.string().max(32)).max(projectSectionKeys.length),
  }).optional(),
  meta: assetFields.optional(),
});
export function mutate(store: Store, raw: unknown) {
  const { action, revision, id, kind, data, meta, removeChildren } = command.parse(raw);
  ensure(revision === store.revision, "Another edit was saved. Reload before saving again.");
  const now = new Date().toISOString();
  if (action === "metadata" || action === "remove") {
    const a = store.media.find((m) => m.id === id);
    ensure(a, "Asset not found.");
    if (action === "remove") {
      ensure(!a.original, "Original assets are preserved.");
      ensure(!usage(store.entries, a.src).length, "Remove all draft and published references first.");
      store.media = store.media.filter((m) => m !== a);
    } else {
      ensure(meta, "Missing metadata.");
      Object.assign(a, meta, { updated: now });
    }
    return a.id;
  }
  ensure(kind, "Choose a content type.");
  const item = store.entries.find((e) => e.id === id && e.kind === kind);
  ensure(
    item || (!id && !single(kind) && (action === "draft" || action === "publish")),
    "Content not found.",
  );
  if (action === "delete" || action === "archive" || action === "duplicate") {
    ensure(item && !single(kind), "Cannot remove a permanent section.");
    if (action === "delete") store.entries.splice(store.entries.indexOf(item), 1);
    if (action === "archive") {
      if (kind === "projects" && item.live) item.aliases.push(item.live.fields.slug);
      item.status = "archived";
      item.live = null;
      item.updated = now;
    }
    if (action === "duplicate") {
      const work = structuredClone(item.work);
      work.fields.title += " (copy)";
      if (kind === "projects") work.fields.slug += "-copy-" + randomUUID().slice(0, 8);
      work.order = store.entries.filter((e) => e.kind === kind).length + 1;
      validate(store, kind, work, false);
      const copy: Entry = {
        kind,
        id: randomUUID(),
        aliases: [],
        work,
        live: null,
        status: "draft",
        created: now,
        updated: now,
      };
      store.entries.push(copy);
      return copy.id;
    }
    return item.id;
  }
  ensure(data, "Missing fields.");
  if (kind === "projects") fillProjectLinks(data, item?.work);
  // Check the saved working copy before mutation. After mutation the adapter
  // would derive both the rows and their expected keys from the same input.
  if (kind === "projects" && item) {
    const missing = missingGalleryImages(item.work.gallery, data.gallery);
    const cleared = projectSectionKeys.filter((key) => item.work.fields[key] && !data.fields[key]);
    const matches = (actual: string[], explicit: string[] = []) => {
      const sorted = [...explicit].sort();
      return actual.length === sorted.length && actual.sort().every((key, i) => key === sorted[i]);
    };
    ensure(
      matches(missing, removeChildren?.gallery) && matches(cleared, removeChildren?.sections),
      "Project images or sections are missing. Reload and explicitly remove or replace them in the editor.",
    );
  }
  validate(store, kind, data, action === "publish", id);
  const entry: Entry = item ?? {
    kind,
    id: randomUUID(),
    work: data,
    live: null,
    status: "draft",
    created: now,
    updated: now,
    aliases: [],
  };
  // Make the requested position unambiguous. A draft move must not shift live rows.
  function position(version: "work" | "live") {
    if (single(entry.kind) || (item && entry[version]?.order === data!.order)) return;
    const others = store.entries
      .filter((e) => e.kind === entry.kind && e !== entry && e[version])
      .sort((a, b) => a[version]!.order - b[version]!.order);
    const slot = Math.max(0, Math.min(others.length, data!.order - 1));
    others.forEach((e, i) => {
      const previous = e[version]!.order;
      e[version]!.order = i + 1 + Number(i >= slot);
      // Mirror the live order only for entries without pending changes.
      if (version === "live" && e.status === "published" && previous !== e.live!.order)
        e.work.order = e.live!.order;
    });
    return slot + 1;
  }
  const workOrder = position("work") ?? data.order;
  const liveOrder = action === "publish" ? position("live") : undefined;
  entry.work = { ...data, order: workOrder };
  entry.updated = now;
  entry.status = action === "publish" ? "published" : "draft";
  if (action === "publish") {
    if (kind === "projects") {
      const old = entry.live?.fields.slug;
      if (old && old !== data.fields.slug) entry.aliases.push(old);
      entry.aliases = entry.aliases.filter((s) => s !== data.fields.slug);
    }
    entry.live = structuredClone({ ...data, order: liveOrder ?? entry.live?.order ?? workOrder });
  }
  if (!item) store.entries.push(entry);
  return entry.id;
}
export function addAsset(store: Store, asset: Asset, replace?: string) {
  const old = store.media.find((m) => m.id === replace);
  if (replace) {
    ensure(
      old && old.type.startsWith("image/") === asset.type.startsWith("image/"),
      "Choose the same type of media to replace.",
    );
    for (const e of store.entries) {
      if (!uses(e.kind, e.work, old.src)) continue;
      for (const key of mediaKeys(e.kind)) if (e.work.fields[key] === old.src) e.work.fields[key] = asset.src;
      for (const g of e.work.gallery) if (g.src === old.src) g.src = asset.src;
      if (e.status === "published") e.status = "draft";
      e.updated = asset.created;
    }
  }
  store.media.unshift(asset);
}
