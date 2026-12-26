// No Supabase URL or API key. The fixture initializes a new cluster on loopback.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Client } from "pg";
import { fixture } from "./pg-fixture";
import { localApi } from "./test-api";
import { decode, encode, encodeEdit, SupabaseRepository, type Edit } from "../src/cms/supabase";
import { importPlan } from "./migration";
import { addAsset, mutate } from "../src/cms/repository";
import { assetBucket, objectKey } from "../src/cms/export";
import { projectSite } from "../src/cms/site";
import { kinds, mediaKeys, type Store } from "../src/cms/model";
import { snapshot as snapshotSchema } from "../src/cms/validation";
import { setPublicDestination } from "../src/cms/contact";

const dir = ".cms/migration-1798027372997";
const sql = (file: string) => readFileSync("supabase/review/" + file + ".sql", "utf8");
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const input = (path: string) => JSON.parse(readFileSync(join(dir, path + ".json"), "utf8"));
const batch = input("batches");
const inventory: { id: string; bucket: string; key: string; sha256: string; size: number }[] =
  input("inventory").assets;
const initial = sql("staging-initial-import-only");
const restore = sql("restore-staging-writer-before-import");
const hosted = "361d52e21d78c75600c3f0871b83c08f";
const privateFn = "portfolio_private.portfolio_commit(integer,jsonb,boolean)";
const publicFn = "public.portfolio_commit(integer,jsonb,boolean)";
const pass = (message: string) => console.log("PASS", message);
type Batch = Record<string, unknown>;
const canonical = (v: unknown) => JSON.parse(JSON.stringify(v));
async function rehearse(db: Client, connectPeer: () => Promise<Client>) {
  const scalar = async (q: string, args: unknown[] = []) => (await db.query(q, args)).rows[0].v;
  assert.equal(await scalar("select host(inet_server_addr()) as v"), "127.0.0.1");
  console.log("Local PostgreSQL", await scalar("select current_setting('server_version') v"));
  const snapshot = new DatabaseSync(join(dir, "backup.sqlite"), { readOnly: true });
  const raw = snapshot.prepare("select revision,data from site where id=1").get()!;
  assert.equal(snapshot.prepare("pragma integrity_check").get()!.integrity_check, "ok");
  assert.equal(raw.revision, 2);
  const source = JSON.parse(String(raw.data));
  snapshot.close();
  assert.equal(source.entries.length, 91);
  assert.equal(source.media.length, 44);
  assert.deepEqual(
    source.entries.map((e: { id: string }) => e.id),
    batch.private_state.order,
  );
  assert.deepEqual(
    source.media.map((a: { id: string }) => a.id),
    batch.private_state.media,
  );
  assert.equal(inventory.length, 44);
  const content = snapshotSchema.parse(source);
  setPublicDestination(content);
  assert.deepEqual(content, input("content"));
  const sourceDigest = sha(readFileSync(join(dir, "backup.sqlite")));
  const files = new Map<string, Buffer>();
  for (const obj of inventory) {
    assert.match(obj.bucket, /^[a-z-]+$/);
    assert.match(obj.key, /^files\/[\w-]+\.(webp|png)$/);
    const bytes = readFileSync(join(dir, "prepared-objects", obj.bucket, obj.key));
    assert.equal(sha(bytes), obj.sha256);
    assert.equal(bytes.length, obj.size);
    files.set(obj.bucket + "/" + obj.key, bytes);
  }
  const api = await localApi(db, files);
  try {
    const actors = [api.owner, api.second];
    const member = await scalar("select id v from auth.users where email='member@example.invalid'");
    await db.query(
      "alter table storage.objects add column id uuid unique, add column metadata jsonb, add column body bytea",
    );
    for (const [i, obj] of inventory.entries()) {
      const bytes = files.get(obj.bucket + "/" + obj.key)!;
      const uuid = "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0");
      await db.query("insert into storage.objects values($1,$2,$3,$4,$5)", [
        obj.bucket,
        obj.key,
        uuid,
        { size: obj.size },
        bytes,
      ]);
    }
    const fingerprint = await scalar(
      "select md5(string_agg(id::text||':'||bucket_id||':'||name||':'||(metadata->>'size'),',' order by id)) v from storage.objects",
    );
    console.log("Fixture fingerprint", fingerprint);
    const localize = (s: string) => s.replaceAll(hosted, fingerprint);
    const marker = (s: string) =>
      createHash("md5").update(s.split("$writer$")[1].replaceAll("\r", "")).digest("hex");
    assert.ok(restore.includes(marker(initial)));
    const localRestore = localize(restore).replace(marker(initial), marker(localize(initial)));
    const normal = sql("staging-normal-writer");
    assert.ok(normal.includes(marker(initial)));
    const localNormal = normal.replace(marker(initial), marker(localize(initial)));
    const restoreNormal = sql("restore-import-after-normal");
    const normalBody = createHash("md5").update(normal.split("$normal$")[1].replaceAll("\r", "")).digest("hex");
    assert.ok(restoreNormal.includes(normalBody));
    assert.ok(restoreNormal.endsWith(initial.slice(initial.indexOf("CREATE OR REPLACE FUNCTION"))));
    const localUndo = localize(restoreNormal);
    mkdirSync(".qa/writer-review", { recursive: true });
    for (const [file, query] of Object.entries({
      initial: localize(initial),
      restore: localRestore,
      normal: localNormal,
      restoreNormal: localUndo,
    })) {
      writeFileSync(".qa/writer-review/" + file + ".sql", query);
      console.log("Local SQL SHA-256", file, sha(query));
    }
    const writerHash = () => scalar("select md5(pg_get_functiondef($1::regprocedure)) v", [privateFn]);
    const original = await writerHash();
    console.log("Base writer fingerprint", original);
    const revision = () => scalar("select revision v from portfolio_private.version where singleton");
    const auditCount = () => scalar("select count(*)::int v from portfolio_private.audit_log");
    async function tx<T>(actor: string | null, work: () => Promise<T>, readOnly = false) {
      await db.query(readOnly ? "begin read only" : "begin");
      try {
        if (actor !== null) {
          await db.query(actor === "anon" ? "set local role anon" : "set local role authenticated");
          if (actor !== "anon") await db.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
        }
        const result = await work();
        await db.query("commit");
        return result;
      } catch (e) {
        await db.query("rollback");
        throw e;
      }
    }
    const install = (s: string) =>
      tx(null, async () => {
        await db.query(s);
      });
    const graph = (actor: string = api.owner) =>
      tx(actor, () => scalar("select public.portfolio_read($1) v", [actor !== "anon"]), true);
    const commit = (actor: string, n: number, b: Batch, importing = false) =>
      tx(actor, () => scalar("select public.portfolio_commit($1,$2,$3) v", [n, b, importing]));
    async function rights(privateDefiner: boolean) {
      const rows = (
        await db.query(
          "select oid=$1::regprocedure as hidden,prosecdef,proconfig,pg_get_userbyid(proowner) as owner," +
            "has_function_privilege('anon',oid,'EXECUTE') as anon,has_function_privilege('authenticated',oid,'EXECUTE') as auth," +
            "exists(select 1 from aclexplode(coalesce(proacl,acldefault('f',proowner))) where grantee=0 and privilege_type='EXECUTE') as everyone " +
            "from pg_proc where oid in ($1::regprocedure,$2::regprocedure) order by hidden",
          [privateFn, publicFn],
        )
      ).rows;
      assert.equal(rows.length, 2);
      for (const r of rows) {
        assert.equal(r.prosecdef, r.hidden ? privateDefiner : true);
        assert.deepEqual(r.proconfig, ['search_path=""']);
        assert.equal(r.owner, "postgres");
        assert.equal(r.anon || r.everyone, false);
        assert.equal(r.auth, !r.hidden);
      }
      assert.equal(
        await scalar(
          "select bool_and(relrowsecurity and not has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE,TRUNCATE') and not has_table_privilege('anon',oid,'INSERT,UPDATE,DELETE,TRUNCATE')) v from pg_class where relnamespace='public'::regnamespace and relkind='r'",
        ),
        true,
      );
      for (const actor of [...actors, member, "anon"]) {
        await assert.rejects(
          tx(actor, () => db.query("select portfolio_private.portfolio_commit(0,'{}',true)")),
          { code: "42501" },
        );
      }
      for (const actor of [member, "anon"]) {
        await assert.rejects(
          tx(actor, () => db.query("select public.portfolio_read(true)")),
          { code: "42501" },
        );
        await assert.rejects(commit(actor, await revision(), batch, true), { code: "42501" });
      }
      for (const actor of actors)
        assert.equal(await tx(actor, () => scalar("select public.portfolio_is_admin() v")), true);
      pass(
        "Wrapper ACL, private isolation, ownership, empty search_path, RLS, both admins and non-admin denials",
      );
    }
    async function checkFiles() {
      const objects = (await db.query("select bucket_id,name,body from storage.objects order by id")).rows;
      assert.equal(objects.length, 44);
      for (const [i, obj] of inventory.entries()) {
        assert.equal(objects[i].name, obj.key);
        assert.equal(objects[i].bucket_id, obj.bucket);
        assert.equal(sha(objects[i].body), obj.sha256);
        assert.equal(sha(readFileSync(join(dir, "prepared-objects", obj.bucket, obj.key))), obj.sha256);
      }
      assert.equal(sha(readFileSync(join(dir, "backup.sqlite"))), sourceDigest);
      pass("44 object paths and SHA-256 digests, read-only backup unchanged");
    }
    await rights(true);
    await assert.rejects(install(initial), /Wrong staging inventory/);
    assert.equal(await writerHash(), original);
    pass("Unchanged staging SQL refused synthetic object IDs without modifying the writer");
    assert.equal(original, "d945a92943e062bb57251cf0b9ce5669");
    await install(localize(initial));
    await rights(true);
    const importHash = await writerHash();
    console.log("Import writer fingerprint", importHash);
    await assert.rejects(install(localize(restore)), /Writer was modified/);
    await install(localRestore);
    assert.equal(await writerHash(), original);
    await install(localize(initial));
    pass(
      "Install, guarded pre-import restoration and reinstall with only local Storage fingerprint substituted",
    );
    const empty = await graph();
    await assert.rejects(commit(api.owner, 0, batch), /Initial import only/);
    for (const [reason, change] of [
      ["invalid inventory", (b: typeof batch) => b.media_assets[0].bytes++],
      ["wrong email", (b: typeof batch) => (b.contact_settings[0].fields.email = "example@example.org")],
      ["incomplete", (b: typeof batch) => b.projects.pop()],
      ["late FK violation", (b: typeof batch) => (b.project_media[0].asset_id = "missing-asset")],
    ] as const) {
      const bad = structuredClone(batch);
      change(bad);
      await assert.rejects(
        commit(api.second, 0, bad, true),
        reason === "late FK violation" ? { code: "23503" } : { code: "P0001" },
      );
      assert.deepEqual(await graph(), empty);
      assert.equal(await auditCount(), 0);
      pass("Atomic rejection: " + reason);
    }
    await db.query("insert into public.expertise(id,fields) values('existing','{}')");
    await assert.rejects(commit(api.owner, 0, batch, true), /Occupied table/);
    assert.equal(await scalar("select id v from public.expertise"), "existing");
    await db.query("delete from public.expertise where id='existing'");
    pass("Occupied destination refused with original row preserved");
    const repo = new SupabaseRepository(api.client());
    const login = await repo.client.auth.signInWithPassword({
      email: api.adminMail,
      password: api.pass(api.adminMail),
    });
    assert.ok(login.data.user && !login.error);
    const plan = {
      directory: dir,
      store: decode({ ...batch, revision: 0 }, true),
      bytes: new Map(inventory.map((m) => [m.id, files.get(m.bucket + "/" + m.key)!])),
    };
    const guardedImport = () => importPlan(plan, repo, { existingObjectsOnly: true });
    const first = plan.store.media[0];
    const bytes = plan.bytes.get(first.id)!;
    plan.bytes.set(first.id, Buffer.from("different"));
    await assert.rejects(guardedImport(), /Object conflict/);
    plan.bytes.set(first.id, bytes);
    const unavailable = structuredClone(plan);
    unavailable.store.media[0].bucket = "missing";
    await assert.rejects(importPlan(unavailable, repo, { existingObjectsOnly: true }), /existing readable/);
    assert.equal(await revision(), 0);
    assert.equal(await auditCount(), 0);
    assert.deepEqual(await guardedImport(), { entries: 91, assets: 44, uploaded: 0, skipped: false });
    assert.deepEqual(await guardedImport(), { entries: 91, assets: 44, uploaded: 0, skipped: true });
    assert.equal(await revision(), 1);
    assert.equal(await auditCount(), 1);
    await repo.client.auth.signOut({ scope: "local" });
    pass("SDK staging path: missing or conflicting file blocked, zero uploads, 91 records, identical retry skipped");
    const imported = await graph();
    const store = decode(imported, true);
    assert.deepEqual(canonical(encode(store)), batch);
    const paths = new Map<string, string>(
      input("inventory").assets.map((m: { from: string; to: string }) => [m.from, m.to]),
    );
    for (const e of content.entries) {
      for (const version of [e.work, e.live]) {
        if (!version) continue;
        for (const k of mediaKeys(e.kind))
          if (version.fields[k]) version.fields[k] = paths.get(version.fields[k])!;
        for (const g of version.gallery) g.src = paths.get(g.src)!;
      }
      const saved = store.entries.find((x) => x.id === e.id)!;
      assert.deepEqual(canonical(saved), canonical(e));
    }
    assert.equal(store.entries.length, 91);
    assert.equal(store.media.length, 44);
    const site = projectSite(decode(await graph("anon"), false));
    assert.equal(site.projects.length, 10);
    assert.equal(site.experience.length, 9);
    assert.equal(site.contact.email, "karinawys24@gmail.com");
    assert.ok(site.projects.every((p) => !p.github && !p.documentUrl && !p.presentationUrl && !p.demo));
    assert.equal(
      await scalar(
        "select count(distinct asset_id)::int v from portfolio_private.media_use where status='published'",
      ),
      43,
    );
    assert.equal(await tx("anon", () => scalar("select count(*)::int v from storage.objects")), 43);
    for (const actor of actors)
      assert.equal(await tx(actor, () => scalar("select count(*)::int v from storage.objects")), 44);
    pass(
      "All 91 records, 44 media, 10 projects, 58 sections, 20 gallery links, 9 experiences and public contact round-trip",
    );
    await checkFiles();
    const altered = structuredClone(batch);
    altered.projects[0].fields.title = "Rejected replacement";
    await assert.rejects(commit(api.second, 0, altered, true), /already initialized/);
    await assert.rejects(commit(api.owner, 1, batch, true), /Initial import only/);
    await assert.rejects(install(localize(initial)), /uninitialized staging/);
    await assert.rejects(install(localRestore), /uninitialized staging/);
    assert.equal(await writerHash(), importHash);
    assert.deepEqual(await graph(api.second), imported);
    assert.equal(await auditCount(), 1);
    pass("Import replay, altered replay, reinstall and restore blocked after revision 1");
    await assert.rejects(install(normal), /unchanged first import/);
    await install(localNormal);
    await rights(false);
    const normalHash = await writerHash();
    await assert.rejects(install(localUndo.replace(normalBody, "invalid")), /Expected unchanged normal/);
    await install(localUndo);
    assert.equal(await writerHash(), importHash);
    assert.deepEqual(await graph(), imported);
    await install(localNormal);
    assert.equal(await writerHash(), normalHash);
    pass("Guarded normal rollback restored the locked import-only definition at revision one without changing data");
    await assert.rejects(install(localNormal), /unchanged first import/);
    assert.equal(await writerHash(), normalHash);
    assert.deepEqual(await graph(), imported);
    pass("Install is schema-only. Superseded and repeated normal writer installations blocked");
    const unchanged = async (change: (b: typeof batch) => void, pattern: RegExp, id?: string) => {
      const b = id ? canonical(encodeEdit(store, { id, action: "publish" })) : structuredClone(batch);
      change(b);
      await assert.rejects(commit(api.second, 1, b), pattern);
      assert.deepEqual(await graph(), imported);
      assert.equal(await auditCount(), 1);
    };
    await assert.rejects(commit(api.owner, 1, batch, true), /Regular edits only/);
    await assert.rejects(commit(api.owner, 0, batch), /Regular edits only/);
    await unchanged((b) => b.projects.pop(), /Missing record/);
    await unchanged((b) => b.projects.push(b.projects[0]), /Duplicate row key/);
    await unchanged((b) => b.media_assets.pop(), /Missing record/);
    await unchanged((b) => (b.media_assets[1].object_key = "files/replaced.png"), /changed media/);
    await unchanged((b) => (b.projects[0].status = "draft"), /implicit unpublish/);
    await unchanged((b) => (b.project_sections = []), /one changed record/);
    await unchanged((b) => {
      b.projects[0].fields.title = "change";
      b.projects[1].fields.title = "change";
    }, /one changed record/);
    await unchanged(
      (b) => (b.contact_settings[0].fields.email = "wrong@example.invalid"),
      /portfolio_destination/,
      batch.contact_settings[0].id,
    );
    await unchanged((b) => b.project_sections.pop(), /explicit edit intent/);
    await unchanged((b) => {
      b.projects.find((p: { id: string }) => p.id === b.project_media[0].project_id).fields.title = "edit";
      b.project_media[0].asset_id = "does-not-exist";
    }, /foreign key/, batch.project_media[0].project_id);
    await unchanged((b) => b.private_state.order.pop(), /Invalid ordering/);
    await unchanged((b) => {
      b.projects[0].fields.title = "edited";
      b.private_state.order.reverse();
    }, /Unrelated inventory/);
    await unchanged((b) => {
      b.projects[0].fields.title = "edited";
      b.education[0].display_order = 17;
    }, /Unrelated order/, batch.projects[0].id);
    await unchanged((b) => {
      b.projects[0].fields.title = "edited";
      b.projects[1].display_order = 17;
    }, /Unrelated order/, batch.projects[0].id);
    pass(
      "Re-import, dropped content, missing/changed media, silent unpublish, bulk edits, broken references and invalid contact/order rejected atomically",
    );

    const read = async (actor: string) => decode(await graph(actor), actor !== "anon");
    // Rehearse additional workflows, rolling back each scenario after verifying its result.
    const rollback = new Error("fixture rollback");
    const scenario = async (actor: string, run: (s: Store, save: (edit?: Edit) => Promise<void>) => Promise<void>) => {
      await assert.rejects(
        tx(actor, async () => {
          const s = structuredClone(store);
          await run(s, async (edit) => {
            const payload = edit ? encodeEdit(s, edit) : encode(s);
            s.revision = await scalar("select public.portfolio_commit($1,$2,false) v", [s.revision, payload]);
            const next = decode(await scalar("select public.portfolio_read(true) v"), true);
            assert.deepEqual(canonical(encode(next)), canonical(encode(s)));
          });
          throw rollback;
        }),
        (e) => {
          if (e !== rollback) throw e;
          return true;
        },
      );
      assert.deepEqual(await graph(), imported);
      assert.equal(await auditCount(), 1);
    };
    // Rejections must leave the full prior graph and revision intact even
    // after several successful writes in the same test transaction.
    const rejectSave = async (s: Store, payload: Batch, reason: RegExp) => {
      const before = await scalar("select public.portfolio_read(true) v");
      await db.query("savepoint invalid_snapshot");
      await assert.rejects(scalar("select public.portfolio_commit($1,$2,false) v", [s.revision, payload]),
        (err: Error) => {
          if (!reason.test(err.message)) throw new Error("Expected " + reason.source + ", got " + err.message);
          return true;
        });
      await db.query("rollback to invalid_snapshot; release invalid_snapshot");
      assert.deepEqual(await scalar("select public.portfolio_read(true) v"), before);
    };
    await scenario(api.owner, async (s, save) => {
      const p = s.entries.find((e) => e.kind === "projects" && e.work.order === 1)!;
      const updated = p.updated;
      for (const order of [5, 1]) {
        const data = { ...structuredClone(p.work), order };
        const edit = { id: p.id, action: "publish", order };
        mutate(s, { id: p.id, action: edit.action, data, kind: p.kind, revision: s.revision });
        p.updated = updated; // No changed title or timestamp to infer the target from.
        const payload = () => canonical(encodeEdit(s, edit));
        const wrongModule = payload();
        wrongModule.intent.module = "education";
        await rejectSave(s, wrongModule, /Invalid target/);
        const cross = payload();
        cross.private_state.details[cross.education[0].id].position = 3;
        await rejectSave(s, cross, /Unrelated order/);
        const swap = payload();
        const [a, b] = swap.projects.slice(1, 3);
        [a.display_order, b.display_order] = [b.display_order, a.display_order];
        for (const row of [a, b]) swap.private_state.details[row.id].position = row.display_order;
        await rejectSave(s, swap, /invalid sibling shift/);
        const gap = payload();
        gap.projects[8].display_order = 99;
        await rejectSave(s, gap, /invalid sibling shift/);
        await save(edit);
        assert.equal(p.live?.order, order);
      }
    });
    pass("Pure reorder 1 → 5 → 1, exact sibling shifts, rejected swaps, gaps, wrong module and foreign positions");
    await scenario(api.second, async (s, save) => {
      const [p, sibling] = s.entries.filter((e) => e.kind === "projects" && e.work.gallery.length > 1);
      const edit = { id: p.id, action: "draft", order: 4 };
      const data = structuredClone(p.work);
      data.fields.title += " pending";
      data.order = 4;
      const live = structuredClone(p.live);
      mutate(s, { id: p.id, action: edit.action, kind: p.kind, revision: s.revision, data });
      await save(edit);
      assert.deepEqual(p.live, live);
      const draft = structuredClone(p.work);
      const other = structuredClone(sibling.work);
      other.fields.title += " revised";
      mutate(s, { id: sibling.id, action: "publish", kind: sibling.kind, data: other, revision: s.revision });
      await save({ id: sibling.id, action: "publish", order: other.order });
      assert.deepEqual(p.work.fields, draft.fields);
      assert.deepEqual(p.work.gallery, draft.gallery);
      const payload = () => canonical(encodeEdit(s, edit));
      const targetRow = (row: { id: string }) => row.id === p.id;
      const omitted = payload();
      omitted.projects = omitted.projects.filter((x: { status: string }) => x.status !== "draft");
      omitted.projects.find(targetRow).fields.title += " changed";
      for (const table of ["project_sections", "project_media"])
        omitted[table] = omitted[table].filter((x: { status: string }) => x.status !== "draft");
      await rejectSave(s, omitted, /Invalid target or transition/);
      delete omitted.intent;
      await rejectSave(s, omitted, /explicit edit intent/);
      for (const table of ["project_sections", "project_media"]) {
        const partial = payload();
        partial.projects.find((x: { status: string }) => x.status === "draft").fields.title += " edited";
        const child = partial[table].findIndex((x: { status: string }) => x.status === "draft");
        assert.ok(child >= 0);
        partial[table].splice(child, 1);
        await rejectSave(s, partial, /Incomplete or unexpected child/);
      }
      const protectedLive = payload();
      protectedLive.projects.find(targetRow).fields.title += " forbidden";
      await rejectSave(s, protectedLive, /protected version/);
      const next = structuredClone(p.work);
      const removed = next.gallery.pop()!;
      mutate(s, { id: p.id, kind: p.kind, action: "draft", data: next, revision: s.revision,
        removeChildren: { gallery: [removed.src], sections: [] } });
      await save({ id: p.id, action: "draft" });
      assert.equal(p.live?.gallery.length, live?.gallery.length);
      mutate(s, { id: p.id, kind: p.kind, action: "publish", data: next, revision: s.revision });
      const publish = { id: p.id, action: "publish" };
      const incomplete = canonical(encodeEdit(s, publish));
      const index = incomplete.project_sections.findIndex((x: { project_id: string }) => x.project_id === p.id);
      assert.ok(index >= 0);
      incomplete.project_sections.splice(index, 1);
      await rejectSave(s, incomplete, /Incomplete or unexpected child/);
      await save(publish);
      assert.deepEqual(p.live?.gallery, next.gallery);
      const again = structuredClone(p.work);
      again.fields.title += " archived draft";
      mutate(s, { id: p.id, kind: p.kind, action: "draft", data: again, revision: s.revision });
      await save({ id: p.id, action: "draft" });
      mutate(s, { id: p.id, kind: p.kind, action: "archive", revision: s.revision });
      const archive = { id: p.id, action: "archive" };
      const damaged = canonical(encodeEdit(s, archive));
      damaged.projects.find(targetRow).fields.title = "lost draft";
      await rejectSave(s, damaged, /protected version/);
      await save(archive);
      assert.equal(p.status, "archived");
      assert.deepEqual(p.work, again);
    });
    pass("Draft reorder, sibling save, omitted draft and children, explicit gallery removal, publish and archive of draft");
    for (const kind of kinds)
      await scenario(api.owner, async (s, save) => {
        const entry = s.entries.find((e) => e.kind === kind)!;
        const data = structuredClone(entry.work);
        data.fields.title += " QA";
        for (const action of ["draft", "publish"]) {
          mutate(s, { action, kind, id: entry.id, data, revision: s.revision });
          await save({ id: entry.id, action });
        }
      });
    pass(
      "Draft and publication with full readback across " +
        kinds.length +
        " CMS kinds, each transaction rolled back",
    );
    await scenario(api.second, async (s, save) => {
      const kind = "projects";
      const original = s.entries.find((e) => e.kind === kind && e.work.gallery.length > 1)!;
      const id = mutate(s, { action: "duplicate", id: original.id, kind, revision: s.revision });
      await save({ id, action: "duplicate" });
      const data = structuredClone(s.entries.find((e) => e.id === id)!.work);
      data.order = 2;
      data.gallery.reverse();
      for (const action of ["draft", "publish", "archive"]) {
        mutate(s, { action, id, kind, data, revision: s.revision });
        await save({ id, action });
      }
    });
    pass("New project, reordered draft and gallery, publish and archive with no permanent fixture changes");
    await scenario(api.second, async (s, save) => {
      const entry = s.entries.find((e) => e.kind === "skills" && e.work.fields.category === "Tool")!;
      const data = structuredClone(entry.work);
      data.fields.category = "Technical";
      for (const action of ["draft", "publish"]) {
        mutate(s, { action, id: entry.id, kind: "skills", data, revision: s.revision });
        await save({ id: entry.id, action });
      }
    });
    pass("Skills and tools category transfer preserves the same record ID");
    for (const actor of actors) await scenario(actor, async (s, save) => {
      const source = s.media[0];
      const body = files.get(assetBucket(source) + "/" + objectKey(source))!;
      const id = "local-upload-proof";
      const asset = { ...source, id, original: false, src: "/api/media/" + id };
      await db.query("insert into storage.objects(bucket_id,name,metadata,body) values($1,$2,$3,$4)",
        [assetBucket(asset), objectKey(asset), { size: body.length }, body]);
      addAsset(s, asset);
      await save();
      asset.caption = "Local metadata update";
      await save();
      assert.equal(await scalar("select jsonb_array_length(public.portfolio_read(true)->'media_assets') v"), 45);
    });
    await checkFiles();
    pass("Both administrator roles uploaded and edited temporary asset metadata in rolled-back transactions");
    const mixed = structuredClone(batch);
    mixed.media_assets[0].caption += " changed";
    mixed.projects[1].display_order = 8;
    await assert.rejects(commit(api.owner, 1, mixed), /Unrelated order/);
    assert.deepEqual(await graph(), imported);
    const publicProject = async (slug: string) =>
      projectSite(await read("anon")).projects.find((p) => p.slug === slug);
    const currentRows = () =>
      scalar("select jsonb_object_agg(id,ctid::text) v from public.projects where status='published'");
    const originalRows = await currentRows();
    for (const [i, actor] of actors.entries()) {
      const peer = actors[1 - i];
      const projectId = "projects-" + (i + 1);
      const start = await read(actor);
      const project = start.entries.find((e) => e.id === projectId)!;
      const originalData = structuredClone(project.work);
      const slug = originalData.fields.slug;
      const data = structuredClone(originalData);
      const links = {
        github: "https://github.com/example/project",
        documentUrl: "https://example.org/report.pdf",
        presentationUrl: "http://example.org/deck.pptx",
        demo: "https://example.org/demo",
      };
      Object.assign(data.fields, links);
      const save = async (action: "publish" | "draft" | "archive") => {
        const store = await read(actor);
        mutate(store, { action, kind: "projects", id: projectId, data, revision: store.revision });
        const n = await commit(actor, store.revision, encodeEdit(store, { id: projectId, action }) as Batch);
        assert.equal(n, store.revision + 1);
        assert.equal(
          await scalar("select actor_id v from portfolio_private.audit_log where revision=$1", [n]),
          actor,
        );
        assert.deepEqual(await graph(actor), await graph(peer));
      };
      await save("draft");
      assert.equal((await publicProject(slug))?.github, undefined);
      assert.equal(
        (await read(peer)).entries.find((e) => e.id === projectId)!.work.fields.documentUrl,
        links.documentUrl,
      );
      const savedDraft = await graph();
      await assert.rejects(commit(peer, start.revision, encode(start) as Batch), { code: "40001" });
      await assert.rejects(commit(peer, savedDraft.revision, batch, true), /Regular edits only/);
      await assert.rejects(
        commit(peer, savedDraft.revision, encode(await read(peer)) as Batch),
        /one changed record/,
      );
      assert.deepEqual(await graph(), savedDraft);
      await save("publish");
      const published = await publicProject(slug);
      assert.ok(published);
      for (const [key, value] of Object.entries(links))
        assert.equal(published[key as keyof typeof links], value);
      data.fields.documentUrl = "https://example.org/new.pdf";
      data.fields.github = "";
      data.fields.demo = "";
      await save("publish");
      const partial = await publicProject(slug);
      assert.ok(
        partial &&
          !partial.github &&
          !partial.demo &&
          partial.documentUrl === data.fields.documentUrl &&
          partial.presentationUrl === links.presentationUrl,
      );
      data.fields.presentationUrl = "";
      data.fields.documentUrl = "";
      await save("publish");
      const empty = await publicProject(slug);
      assert.ok(empty && !empty.github && !empty.demo && !empty.documentUrl && !empty.presentationUrl);
      await save("archive");
      assert.equal(await publicProject(slug), undefined);
      const archived = (await read(peer)).entries.find((e) => e.id === projectId)!;
      assert.equal(archived.status, "archived");
      assert.deepEqual(archived.work, originalData);
      await save("publish");
      assert.ok(await publicProject(slug));
      const actions = await scalar(
        "select array_agg(distinct x->>'action') v from portfolio_private.audit_log a, lateral jsonb_array_elements(a.changes->'records') x where a.actor_id=$1 and x->>'id'=$2 and a.revision>1",
        [actor, projectId],
      );
      for (const action of ["draft", "publish", "archive"]) assert.ok(actions.includes(action));
      pass(
        "Administrator " +
          (i + 1) +
          ": draft isolation, stale peer, four/two/zero links, archive, republish and attributed audit",
      );
    }
    const after = await currentRows();
    for (const key of Object.keys(originalRows))
      if (!["projects-1", "projects-2"].includes(key)) assert.equal(originalRows[key], after[key]);
    const final = await read(api.owner);
    assert.equal(final.entries.length, 91);
    assert.equal(final.media.length, 44);
    assert.equal(projectSite(final).projects.length, 10);
    assert.equal(await revision(), 13);
    await assert.rejects(install(localUndo), /Expected unchanged normal/);
    assert.equal(await writerHash(), normalHash);
    assert.equal(await auditCount(), 13);
    for (const entry of final.entries) {
      const orig = store.entries.find((e) => e.id === entry.id)!;
      assert.deepEqual(entry.work, orig.work);
      assert.deepEqual(entry.live, orig.live);
      assert.equal(entry.status, orig.status);
    }
    assert.deepEqual(final.media, store.media);
    await checkFiles();
    pass(
      "All original working and public values restored, unchanged project rows retained their physical tuples, revision 13 with 13 audits",
    );
    // Hold the first commit open and observe a real wait on the version lock.
    const peer = await connectPeer();
    try {
      const winner = canonical(encodeEdit(final, { id: batch.projects[0].id, action: "publish" }));
      const loser = canonical(encodeEdit(final, { id: batch.projects[1].id, action: "publish" }));
      winner.projects[0].fields.title = "Local lock test";
      loser.projects[1].fields.title = "Stale write";
      const call = "select public.portfolio_commit($1,$2,false) v";
      await peer.query("begin; set local role authenticated; set local statement_timeout='10s'");
      const pid = (await peer.query("select pg_backend_pid() pid, set_config('request.jwt.claim.sub',$1,true)", [api.second])).rows[0].pid;
      const rejected = await tx(api.owner, async () => {
        assert.equal(await scalar(call,[13,winner]),14);
        const stale = peer.query(call,[13,loser]).then(()=>"unexpected commit",(e:{code:string})=>e.code);
        let waiting = false;
        for (let i=0; i<100 && !waiting; i++) {
          waiting = await scalar("select pg_backend_pid()=any(pg_blocking_pids($1)) v from pg_sleep(0.01)",[pid]);
        }
        assert.ok(waiting, "Expected the second writer to wait for the first");
        return { stale };
      });
      assert.equal(await rejected.stale,"40001");
      await peer.query("rollback");
      assert.deepEqual(canonical(encode(await read(api.second))), canonical({ ...winner, intent: undefined }));
      assert.equal(await auditCount(),14);
      assert.equal(await commit(api.second,14,encodeEdit(final, { id: batch.projects[0].id, action: "publish" }) as Batch),15);
      assert.deepEqual(canonical(encode(await read(api.owner))),canonical(encode(final)));
      assert.equal(await auditCount(),15);
      pass("Overlapping administrator transactions: observed lock, one commit, one 40001, no lost edits or extra audit event");
    } finally {
      await peer.end();
    }
    if (process.argv.includes("--browser")) await (await import("./test-remote")).browserSmoke(api, async (post, page) => {
      const before = await graph();
      const current = decode(before, true);
      const project = current.entries.find((e) => e.kind === "projects" && e.work.gallery.length === 3)!;
      const data = structuredClone(project.work);
      data.gallery.pop();
      const request = { action: "publish", kind: project.kind, id: project.id, revision: current.revision, data };
      const count = api.publishCounts.length;
      const status = await post(request);
      console.log("Omission check", { status, before: project.work.gallery.length,
        rpc: api.publishCounts[count] ?? "blocked before RPC", revision: await revision() });
      assert.equal(status, 422);
      assert.equal(await post({ ...request, action: "draft" }), 422);
      assert.equal(await post({ ...request, removeChildren: { gallery: ["wrong-image"], sections: [] } }), 422);
      const withoutSection = structuredClone(project.work);
      assert.ok(withoutSection.fields.problem);
      withoutSection.fields.problem = "";
      assert.equal(await post({ ...request, data: withoutSection }), 422);
      assert.equal(api.publishCounts.length, count);
      assert.deepEqual(await graph(), before);
      assert.equal(await auditCount(), current.revision);
      pass("Publish with missing gallery image and no removal action blocked before RPC, revision and audit unchanged");
      await page.goto("/admin/projects/" + project.id + "/edit");
      await page.getByRole("button", { name: "Gallery & Links" }).click();
      await page.getByRole("button", { name: "Remove image" }).last().click();
      const published = page.waitForResponse((r) => r.url().endsWith("/api/admin/content") && r.request().method() === "POST");
      await page.getByRole("button", { name: "Save & Publish" }).click();
      assert.equal((await published).status(), 200);
      await page.getByRole("status").filter({ hasText: "Published." }).waitFor();
      const saved = (await read(api.second)).entries.find((e) => e.id === project.id)!;
      assert.deepEqual(saved.live?.gallery, data.gallery);
      assert.deepEqual(api.publishCounts[count], { rows: 2, keys: 2 });
      assert.equal(await revision(), current.revision + 1);
      assert.equal(await auditCount(), current.revision + 1);
      await checkFiles();
      pass("Explicit Remove image and Save & Publish in Chromium persisted exactly two images and two intent keys");
    });
  } finally {
    api.close();
  }
}
fixture(rehearse).catch((e) => {
  console.error(
    e.code ?? e.name,
    String(e.message).split("\n")[0].slice(0, 150),
    e.where?.slice(0, 180),
    e.stack
      ?.split("\n")
      .filter((s: string) => s.includes("test-reviewed-writers"))
      .slice(-3),
  );
  process.exitCode = 1;
});
