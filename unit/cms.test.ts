import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../src/cms/seed";
import { validate, snapshot } from "../src/cms/validation";
import { projectSite } from "../src/cms/site";
import { mutate, addAsset } from "../src/cms/repository";
import { uses, kinds } from "../src/cms/model";
import { prepare } from "../src/cms/upload";
import { PDFDocument } from "pdf-lib";
test("all seeded records are valid and published with stable IDs", () => {
  const store = snapshot.parse(seed());
  assert.deepEqual(
    store.entries.map((e) => e.id),
    seed().entries.map((e) => e.id),
  );
  for (const entry of store.entries) validate(store, entry.kind, entry.work, true, entry.id);
  assert.equal(projectSite(store).experience.length, 9);
  assert.equal(projectSite(store).projects.length, 10);
  const credits = projectSite(store).list("publications").map(({fields}) => [fields.year, fields.role]);
  assert.deepEqual(credits, [["2024", "Co-author"], ["2025 conference · Published 2026", "Co-author"]]);
});
test("all modules isolate drafts, support publication, and validate order", () => {
  const store = seed();
  for (const kind of kinds) {
    const e = store.entries.find((e) => e.kind === kind)!;
    const data = structuredClone(e.work);
    const title = data.fields.title;
    data.fields.title += " edited";
    const req = { data, kind, id: e.id, revision: 0 };
    mutate(store, { ...req, action: "draft" });
    assert.equal(projectSite(store).list(kind)[0].fields.title, title);
    assert.equal(projectSite(store, true).list(kind)[0].fields.title, title + " edited");
    mutate(store, { ...req, action: "publish" });
    assert.equal(projectSite(store).list(kind)[0].fields.title, title + " edited");
  }
});
test("project saves require the exact removed children, including duplicate image occurrences", () => {
  const store = seed();
  const entry = store.entries.find((e) => e.kind === "projects" && e.work.gallery.length >= 2)!;
  const command = { kind: entry.kind, id: entry.id, revision: store.revision };
  const data = structuredClone(entry.work);
  data.gallery.reverse();
  data.gallery.push(structuredClone(data.gallery[0]));
  mutate(store, { ...command, action: "draft", data });
  const before = structuredClone(store);
  const removed = data.gallery.pop()!;
  assert.throws(() => mutate(store, { ...command, action: "publish", data }), /explicitly remove/);
  assert.deepEqual(store, before);
  const removeChildren = { gallery: [removed.src], sections: [] as string[] };
  data.fields.problem = "";
  assert.ok(entry.work.fields.problem);
  assert.throws(() => mutate(store, { ...command, action: "draft", data, removeChildren }), /explicitly remove/);
  assert.deepEqual(store, before);
  removeChildren.sections.push("problem");
  mutate(store, { ...command, action: "draft", data, removeChildren });
  assert.deepEqual(entry.live, before.entries.find((e) => e.id === entry.id)!.live);
  mutate(store, { ...command, action: "publish", data });
  assert.deepEqual(entry.live?.gallery, data.gallery);
  assert.equal(entry.live?.fields.problem, "");
});
test("unsafe links, duplicate slugs, broken media and stale revisions fail", () => {
  const store = seed();
  for (const [id, key, value] of [
    ["projects-1", "slug", "wore"],
    ["profile-1", "primaryUrl", "javascript:alert()"],
    ["profile-1", "photo", "/unlisted.png"],
    ["settings-1", "canonical", "http://localhost"],
    ["contact-1", "links", "Example | //example.org"],
    ["experience-1", "end", "2024-01"],
  ]) {
    const e = store.entries.find((e) => e.id === id)!;
    const data = structuredClone(e.work);
    data.fields[key] = value;
    assert.throws(() => mutate(store, { id, action: "publish", kind: e.kind, revision: 0, data }));
  }
  assert.throws(() => mutate(store, { id: "projects-1", kind: "projects", revision: 10, action: "delete" }));
});
test("replacement creates a private working copy and retains original references", () => {
  const store = seed();
  const a = store.media.find((a) => a.category === "Project visuals")!;
  const src = "/api/media/test";
  addAsset(store, { ...a, id: "test", src, original: false }, a.id);
  assert.ok(store.entries.some((e) => uses(e.kind, e.work, src)));
  assert.ok(!store.entries.some((e) => e.live && uses(e.kind, e.live, src)));
  assert.throws(() => mutate(store, { action: "remove", id: "test", revision: 0 }));
});
test("real PDF parses, spoofed or unsupported files are refused", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const form = new FormData();
  form.set("category", "Credentials");
  form.set("caption", "");
  form.set("alt", "");
  form.set("file", new File([new Uint8Array(await pdf.save())], "test.pdf", { type: "application/pdf" }));
  assert.equal((await prepare(form)).asset.type, "application/pdf");
  for (const type of ["image/svg+xml", "image/png", "application/pdf"]) {
    form.set("file", new File(["invalid"], type === "image/png" ? "bad.png" : "bad.pdf", { type }));
    await assert.rejects(prepare(form));
  }
});

test("reorder affects public positions only after publishing and redirects survive archives", () => {
  const store = seed();
  const e = store.entries.find((e) => e.id === "projects-3")!;
  const data = structuredClone(e.work);
  data.order = 1;
  const req = { id: e.id, kind: e.kind, data, revision: 0 };
  mutate(store, { ...req, action: "draft" });
  assert.equal(projectSite(store, true).projects[0].slug, data.fields.slug);
  assert.equal(projectSite(store).projects[2].slug, data.fields.slug);
  mutate(store, { ...req, action: "publish" });
  assert.equal(projectSite(store).projects[0].slug, data.fields.slug);
  mutate(store, { id: e.id, kind: e.kind, revision: 0, action: "archive" });
  const old = data.fields.slug;
  data.fields.slug = "new-slug";
  mutate(store, { ...req, action: "publish" });
  assert.deepEqual(projectSite(store).projects[0].aliases, [old]);
});
