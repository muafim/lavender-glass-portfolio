import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { fixture } from "./pg-fixture";
import { localApi } from "./test-api";
import { dryRun, importPlan } from "./migration";
import { checkProjectLinks } from "./check-project-links";
import { SupabaseRepository, encode } from "../src/cms/supabase";
import { addAsset, mutate } from "../src/cms/repository";
import { prepare } from "../src/cms/upload";
import { kinds } from "../src/cms/model";
import { projectSite } from "../src/cms/site";
import type { Json } from "../src/cms/database.types";

async function main() {
  const plan = await dryRun(".cms");
  await fixture(async (db) => {
    const api = await localApi(db);
    try {
      const anonymous = new SupabaseRepository(api.client());
      const member = new SupabaseRepository(api.client());
      const admin = new SupabaseRepository(api.client());
      const other = new SupabaseRepository(api.client());
      for (const [repo, email] of [
        [member, "member@example.invalid"],
        [admin, api.adminMail],
        [other, api.secondMail],
      ] as const) {
        const login = await repo.client.auth.signInWithPassword({ email, password: api.pass(email) });
        assert.ok(login.data.user && !login.error, "Test sign-in contract");
      }
      assert.equal(
        (await db.query("select count(*) from storage.buckets where not public")).rows[0].count,
        "5",
      );
      await db.query("begin;set local role authenticated");
      const grants = await db.query(
        "select row_security_active('public.projects') as rls, has_table_privilege('authenticated','portfolio_private.admins','UPDATE') as promote,has_table_privilege('authenticated','public.projects','INSERT') as direct",
      );
      assert.deepEqual(grants.rows[0], { rls: true, promote: false, direct: false });
      assert.equal(
        (await db.query("select count(*) from pg_tables where schemaname='public' and rowsecurity")).rows[0]
          .count,
        "20",
      );
      await db.query("rollback");
      for (const r of [anonymous, member]) {
        await assert.rejects(r.load(true));
        await assert.rejects(r.save(structuredClone(plan.store)));
        await assert.rejects(r.put(plan.store.media[0], plan.bytes.get(plan.store.media[0].id)!));
      }
      console.log(
        "PASS RLS active, admin allowlist, no role escalation or direct writes, unauthorized upload blocked",
      );
      const imported = await importPlan(plan, admin);
      assert.equal(imported.entries, plan.store.entries.length);
      assert.equal(imported.uploaded, plan.store.media.length);
      assert.equal((await importPlan(plan, admin)).uploaded, 0);
      console.log("PASS insert, compare every asset, idempotent replay", imported);
      const store = await admin.load(true);
      await checkProjectLinks(admin, anonymous, store);
      Object.assign(store, await admin.load(true));
      const visitor = await anonymous.load();
      assert.equal(visitor.media.length, 0);
      const before = projectSite(plan.store);
      const published = projectSite(visitor);
      for (const kind of kinds) {
        if (kind === "contact" && !before.contact.visible) continue;
        const expected = before.list(kind);
        // CV provenance stays in the editor. Only project records expose a source page on the site.
        if (kind !== "projects") {
          for (const item of expected) item.sourcePage = undefined;
        }
        assert.deepEqual(published.list(kind), expected, "Published projection changed in " + kind);
        assert.deepEqual(
          projectSite(store).list(kind),
          before.list(kind),
          "Editor provenance changed in " + kind,
        );
      }
      assert.deepEqual(
        published.experience,
        before.experience,
        "Company logo labels or timeline content changed",
      );
      console.log("PASS public fields, ordering, slugs and gallery links across all modules");
      assert.equal(projectSite(visitor).experience.length, 9);
      assert.equal(projectSite(visitor).projects.length, 10);
      assert.ok(await anonymous.read("seed-35"));
      const original = store.entries.find((e) => e.id === "projects-1")!;
      const data = structuredClone(original.work);
      data.fields.title = "Private draft " + randomBytes(6).toString("hex");
      mutate(store, {
        action: "draft",
        id: original.id,
        kind: original.kind,
        data,
        revision: store.revision,
      });
      const stale = structuredClone(store);
      await admin.save(store);
      await assert.rejects(admin.save(stale));
      await assert.rejects(importPlan(plan, admin), /different content/);
      for (const repo of [anonymous, member]) {
        const shared = await repo.load();
        assert.ok(!JSON.stringify(shared).includes(data.fields.title));
      }
      const bad = JSON.parse(JSON.stringify(encode(store)));
      bad.project_media[0].asset_id = "not-found";
      const attempt = await admin.client.rpc("portfolio_commit", {
        batches: bad as Json,
        expected: store.revision,
      });
      assert.ok(attempt.error);
      const after = await admin.load(true);
      assert.equal(after.revision, store.revision);
      assert.equal(after.entries.find((e) => e.id === original.id)?.work.fields.title, data.fields.title);
      for (const role of ["anon", "authenticated"]) {
        await db.query("begin");
        await db.query("set local role " + role);
        assert.equal(
          (await db.query("select count(*) from public.projects where status <> 'published'")).rows[0].count,
          "0",
        );
        if (role === "authenticated")
          assert.equal((await db.query("select count(*) from public.media_assets")).rows[0].count, "0");
        else
          assert.equal(
            (await db.query("select has_table_privilege('anon','public.media_assets','SELECT') as permitted"))
              .rows[0].permitted,
            false,
          );
        await db.query("rollback");
      }
      console.log("PASS draft isolation, stale update, rollback on broken FK, remote edit conflict");
      for (const editor of [admin, other]) {
        const store = await editor.load(true);
        const form = new FormData();
        form.set(
          "file",
          new File([readFileSync("public/images/karina-social.png")], "cover.png", { type: "image/png" }),
        );
        form.set("alt", "Fixture cover");
        form.set("caption", "");
        form.set("category", "Project visuals");
        const { asset, body } = await prepare(form);
        addAsset(store, asset);
        await editor.put(asset, body);
        await editor.save(store);
        assert.equal(await anonymous.read(asset.id), undefined);
        const copy = mutate(store, {
          action: "duplicate",
          id: original.id,
          kind: original.kind,
          revision: store.revision,
        });
        const work = structuredClone(store.entries.find((e) => e.id === copy)!.work);
        work.fields.title = "Fixture project";
        work.fields.slug = "new-fixture";
        work.gallery = [{ src: asset.src, alt: asset.alt, caption: "" }];
        const links = {
          github: "https://github.com/example/fixture",
          documentUrl: "https://example.org/report.pdf",
          presentationUrl: "http://example.org/slides.pptx",
          demo: "https://example.org/demo",
        };
        async function saveLinks(action: "publish" | "draft", values: typeof links) {
          Object.assign(work.fields, values);
          mutate(store, { action, id: copy, kind: "projects", data: work, revision: store.revision });
          await editor.save(store);
        }
        async function checkLinks(values: typeof links, draft = false) {
          const saved = draft ? await editor.load(true) : await anonymous.load();
          const fields = saved.entries.find(e => e.id === copy)!.work.fields;
          for (const [key, expected] of Object.entries(values)) assert.equal(fields[key], expected);
        }
        await saveLinks("publish", links);
        await checkLinks(links);
        const some = { ...links, github: "", documentUrl: "https://example.org/v2.pdf", demo: "" };
        await saveLinks("draft", some);
        await checkLinks(some, true);
        await checkLinks(links);
        await saveLinks("publish", some);
        await checkLinks(some);
        const none = { ...some, documentUrl: "", presentationUrl: "" };
        await saveLinks("publish", none);
        await checkLinks(none);
        console.log("PASS project link draft isolation, editing, publication and clearing");
        assert.ok(await anonymous.read(asset.id));
        assert.equal(await editor.remove(asset), false);
        assert.throws(() => mutate(store, { action: "remove", id: asset.id, revision: store.revision }));
        mutate(store, { action: "archive", id: copy, kind: "projects", revision: store.revision });
        await editor.save(store);
        assert.equal(await anonymous.read(asset.id), undefined);
        assert.ok(await editor.read(asset.id));
        mutate(store, { action: "delete", id: copy, kind: "projects", revision: store.revision });
        await editor.save(store);
        mutate(store, { action: "remove", id: asset.id, revision: store.revision });
        await editor.save(store);
        assert.ok(await editor.remove(asset));
        console.log(
          "PASS real SQL and Storage policies for draft, publication, archive, delete, immutable references",
        );
      }
      const audit = await db.query(
        "select actor_id, actor_email, jsonb_array_elements(changes->'records')->>'action' as action from portfolio_private.audit_log",
      );
      for (const [id, email] of [
        [api.owner, api.adminMail],
        [api.second, api.secondMail],
      ]) {
        const actions = audit.rows
          .filter((r) => r.actor_id === id && r.actor_email === email)
          .map((r) => r.action);
        for (const action of ["upload", "publish", "archive", "remove"])
          assert.ok(actions.includes(action), "Missing " + action);
      }
      assert.equal(
        (
          await db.query(
            "select has_table_privilege('authenticated','portfolio_private.audit_log','INSERT,UPDATE,DELETE,SELECT') as granted",
          )
        ).rows[0].granted,
        false,
      );
      console.log("PASS equal rights and private immutable audit attribution for both administrator UUIDs");
      Object.assign(store, await admin.load(true));
      const contact = store.entries.find((e) => e.kind === "contact")!;
      contact.work.fields.visible = "";
      mutate(store, {
        action: "publish",
        kind: contact.kind,
        id: contact.id,
        data: contact.work,
        revision: store.revision,
      });
      await admin.save(store);
      assert.ok(!JSON.stringify(await anonymous.load()).includes(contact.work.fields.email));
      assert.ok((await admin.load(true)).entries.find((e) => e.kind === "contact")!.work.fields.email);
      console.log("PASS hidden contact stays private");
      contact.work.fields.visible = "yes";
      mutate(store, {
        action: "publish",
        kind: "contact",
        id: contact.id,
        data: contact.work,
        revision: store.revision,
      });
      await other.save(store);
      assert.equal(projectSite(await anonymous.load()).social.email, api.secondMail);
      assert.ok(!JSON.stringify(await anonymous.load()).includes(api.adminMail));
      const badContact = JSON.parse(JSON.stringify(encode(store)));
      badContact.contact_settings[0].fields.email = api.adminMail;
      const rejected = await other.client.rpc("portfolio_commit", {
        expected: store.revision,
        batches: badContact,
      });
      assert.ok(rejected.error);
      assert.equal((await other.load(true)).revision, store.revision);
      assert.equal(
        (await db.query("select count(*) from portfolio_private.audit_log")).rows[0].count,
        String(store.revision),
      );
      console.log("PASS stale public address blocked, failed writes produce no committed audit records");
      await db.query("update auth.users set email_confirmed_at=null where id=$1", [api.second]);
      await assert.rejects(other.load(true));
      await db.query(
        "update auth.users set email_confirmed_at=now(),email='changed@example.invalid' where id=$1",
        [api.second],
      );
      await assert.rejects(other.load(true));
      await db.query("update auth.users set email=$1 where id=$2", [api.secondMail, api.second]);
      if (process.argv.includes("--browser")) await (await import("./test-remote")).browserSmoke(api);
      await db.query("update portfolio_private.admins set enabled=false where user_id=$1", [api.owner]);
      await other.load(true);
      await assert.rejects(admin.load(true));
      console.log("PASS administrator revocation");
    } finally {
      api.close();
    }
  });
}
main().catch((e) => {
  console.error(
    e.name,
    e.message?.slice(0, 220),
    e.stack
      ?.split("\n")
      .filter((s: string) => s.includes(" at "))
      .slice(0, 4),
  );
  process.exitCode = 1;
});
