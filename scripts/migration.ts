import { setPublicDestination } from "../src/cms/contact";
import { backup, DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import sharp from "sharp";
import { snapshot, ensure, validate } from "../src/cms/validation";
import { mediaKeys, uses, type Store, type Asset } from "../src/cms/model";
import { assetBucket, objectKey } from "../src/cms/export";
import { decode, encode, type SupabaseRepository, isAdmin } from "../src/cms/supabase";
import { seed } from "../src/cms/seed";
import { prepare } from "../src/cms/upload";

const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const canonical = (s: Store) => JSON.parse(JSON.stringify(encode(s)));
export type Plan = { store: Store; bytes: Map<string, Buffer>; directory: string };
export async function dryRun(folder: string, approvedPdfs: string[] = []): Promise<Plan> {
  const source = join(folder, "portfolio.sqlite");
  ensure(existsSync(source), "No SQLite source. Select an existing instance first.");
  const directory = join(folder, "migration-" + Date.now());
  mkdirSync(directory, { mode: 0o700 });
  const write = (name: string, x: unknown) =>
    writeFileSync(join(directory, name), JSON.stringify(x, null, 2), { mode: 0o600 });
  const file = join(directory, "backup.sqlite");
  const live = new DatabaseSync(source, { readOnly: true });
  try {
    await backup(live, file);
  } finally {
    live.close();
  }
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const row = db.prepare("select data from site where id=1").get();
    const store = snapshot.parse(JSON.parse(String(row?.data)));
    setPublicDestination(store);
    write("content.json", store);
    ensure(new Set(store.entries.map((e) => e.id)).size === store.entries.length, "Duplicate record IDs.");
    ensure(
      new Set(store.media.map((m) => m.id)).size === store.media.length &&
        new Set(store.media.map((m) => m.src)).size === store.media.length,
      "Duplicate media identities.",
    );
    const bytes = new Map<string, Buffer>(),
      remap = new Map<string, string>();
    const inventory: object[] = [],
      problems: string[] = [];
    const bundled = new Set(seed().media.map((m) => m.src));
    for (const a of store.media) {
      try {
        const old = a.src;
        const blob = old === "/api/media/" + a.id;
        ensure(
          blob || (a.original && bundled.has(old) && /^\/(images|logos)\/[\w/-]+\.(svg|png|webp)$/.test(old)),
          "Unrecognized asset",
        );
        let body = blob
          ? Buffer.from(db.prepare("select body from files where id=?").get(a.id)?.body as Uint8Array)
          : readFileSync(join("public", old));
        ensure(body.length > 0 && body.length <= 10485760 && body.length === a.size, "Size mismatch");
        if (a.type === "application/pdf") {
          ensure(
            blob &&
              approvedPdfs.includes(a.id) &&
              store.entries.some((e) => e.live && uses(e.kind, e.live, old)),
            "PDF requires explicit approval of a published file",
          );
          const form = new FormData();
          form.set("file", new File([new Uint8Array(body)], a.name, { type: a.type }));
          for (const k of ["category", "alt", "caption"] as const) form.set(k, a[k]);
          await prepare(form);
        } else if (a.type === "image/svg+xml") {
          ensure(!blob && a.original, "Untrusted SVG");
          // Rasterize only existing, allowlisted artwork. Uploads never accept SVG.
          body = await sharp(body, { density: 72, limitInputPixels: 24000000 })
            .resize({ width: 512, height: 512, fit: "inside" })
            .png()
            .toBuffer();
          a.type = "image/png";
          a.name = a.name.replace(/\.svg$/i, ".png");
        } else {
          const image = sharp(body, { limitInputPixels: 24000000, failOn: "warning" });
          const meta = await image.metadata();
          ensure(
            ["png", "jpeg", "webp"].includes(meta.format) &&
              a.type === "image/" + meta.format &&
              (!meta.pages || meta.pages === 1),
            "Unsupported image",
          );
          await image.stats();
        }
        a.src = "/api/media/" + a.id;
        a.bucket = assetBucket(a);
        a.size = body.byteLength;
        remap.set(old, a.src);
        bytes.set(a.id, body);
        inventory.push({
          id: a.id,
          from: old,
          to: a.src,
          bucket: a.bucket,
          key: objectKey(a),
          size: a.size,
          sha256: digest(body),
        });
      } catch (error) {
        problems.push(
          a.id +
            ": " +
            (error instanceof Error && error.name !== "Error"
              ? error.name
              : "missing, invalid, altered or not approved"),
        );
      }
    }
    for (const e of store.entries) {
      try {
        for (const data of [e.work, e.live]) {
          if (!data) continue;
          for (const key of mediaKeys(e.kind))
            if (data.fields[key]) data.fields[key] = remap.get(data.fields[key]) ?? data.fields[key];
          for (const g of data.gallery) g.src = remap.get(g.src) ?? g.src;
        }
        validate(store, e.kind, e.work, e.status === "published", e.id);
        if (e.live) validate(store, e.kind, e.live, true, e.id);
      } catch {
        problems.push("Invalid content or media references in " + e.id);
      }
    }
    write("inventory.json", { assets: inventory, problems });
    ensure(
      !problems.length,
      "Review " +
        join(directory, "inventory.json") +
        " before continuing. " +
        problems.length +
        " issues found.",
    );
    store.revision = 0;
    const payload = canonical(store);
    const check = decode({ ...payload, revision: 0 }, true);
    ensure(isDeepStrictEqual(canonical(check), payload), "Lossy mapping detected. Import blocked.");
    write("batches.json", payload);
    return { store, bytes, directory };
  } finally {
    db.close();
  }
}
async function compare(repo: SupabaseRepository, a: Asset, expected: Buffer) {
  const response = await repo.client.storage.from(assetBucket(a)).download(objectKey(a));
  if (!response.data) return false;
  ensure(
    digest(new Uint8Array(await response.data.arrayBuffer())) === digest(expected),
    "Object conflict for " + a.id + ". No overwrite performed.",
  );
  return true;
}
export async function importPlan(
  plan: Plan,
  repo: SupabaseRepository,
  options: { existingObjectsOnly?: boolean } = {},
) {
  ensure(await isAdmin(repo.client), "An allowlisted administrator is required.");
  const current = await repo.load(true);
  const occupied = current.revision !== 0 || current.entries.length > 0 || current.media.length > 0;
  if (occupied)
    ensure(
      isDeepStrictEqual(canonical(current), canonical(plan.store)),
      "Destination contains different content. Import stopped before upload.",
    );
  let uploaded = 0;
  for (const asset of plan.store.media) {
    const body = plan.bytes.get(asset.id)!;
    if (await compare(repo, asset, body)) continue;
    ensure(!options.existingObjectsOnly, "Expected an existing readable object. Staging import stopped.");
    ensure(!occupied, "A previously imported object is missing. Reconcile it manually.");
    try {
      await repo.put(asset, body);
    } catch {
      throw Error("Upload failed for " + asset.id + ". Existing objects are never overwritten.");
    }
    ensure(await compare(repo, asset, body), "Verification failed for " + asset.id);
    uploaded++;
  }
  if (!occupied) await repo.save(structuredClone(plan.store), true);
  const verified = await repo.load(true);
  ensure(
    isDeepStrictEqual(canonical(verified), canonical(plan.store)),
    "Destination verification failed. Inspect the private inventory.",
  );
  return { entries: verified.entries.length, assets: verified.media.length, uploaded, skipped: occupied };
}
