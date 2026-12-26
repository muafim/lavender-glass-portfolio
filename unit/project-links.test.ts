import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../src/cms/seed";
import { mutate } from "../src/cms/repository";
import { projectSite } from "../src/cms/site";
import { InputError, snapshot } from "../src/cms/validation";
import { projectSchema } from "../src/content/schema";

const urls = {
  github: "https://github.com/example/analysis",
  documentUrl: "https://example.org/report.pdf?version=2&lang=en",
  presentationUrl: "https://example.org/slides.pptx#slide=2",
  demo: "https://example.org/demo",
};

test("older snapshots and submissions preserve existing links and allow explicit clearing", () => {
  const old = seed();
  const original = old.entries.find(e => e.kind === "projects")!;
  for (const revision of [original.work, original.live!]) {
    delete revision.fields.documentUrl;
    delete revision.fields.presentationUrl;
    revision.fields.github = urls.github;
    revision.fields.demo = urls.demo;
  }
  const store = snapshot.parse(old);
  const entry = store.entries.find(e => e.id === original.id)!;
  for (const revision of [entry.work, entry.live!]) {
    assert.equal(revision.fields.documentUrl, "");
    assert.equal(revision.fields.presentationUrl, "");
    assert.equal(revision.fields.github, urls.github);
    assert.equal(revision.fields.demo, urls.demo);
  }
  const save = (fields: Record<string, string>) => {
    const data = structuredClone(original.work);
    Object.assign(data.fields, fields);
    mutate(store, { kind: "projects", id: entry.id, revision: store.revision, action: "publish", data });
    return projectSite(store).projects.find(p => p.slug === data.fields.slug)!;
  };
  save(urls);
  const retained = save({ title: "Updated title" });
  assert.equal(retained.documentUrl, urls.documentUrl);
  assert.equal(retained.presentationUrl, urls.presentationUrl);
  assert.deepEqual(retained.gallery, original.work.gallery);
  const cleared = save({ documentUrl: "  ", presentationUrl: "" });
  assert.equal(cleared.documentUrl, undefined);
  assert.equal(cleared.presentationUrl, undefined);
  assert.equal(cleared.github, urls.github);
  assert.equal(cleared.demo, urls.demo);
});

test("all four project fields accept HTTP and HTTPS and reject unsafe URLs in drafts and publications", () => {
  const store = seed();
  const entry = store.entries.find(e => e.kind === "projects")!;
  const data = structuredClone(entry.work);
  const request = { kind: "projects", id: entry.id, revision: store.revision, data };
  for (const key of Object.keys(urls) as (keyof typeof urls)[]) {
    for (const url of [urls[key], urls[key].replace("https:", "http:")]) {
      data.fields[key] = url;
      mutate(store, { ...request, action: "publish" });
      assert.equal(projectSite(store).projects[0][key], url);
      assert.equal(projectSchema.shape[key].parse(url), url);
    }
    for (const invalid of [
      "ftp://github.com/a/b", "javascript:alert(1)", "data:text/html,test", "//github.com/a/b",
      "/report.pdf", "https:github.com/a/b", "https:///github.com/a/b", "http://", "https://bad host/",
      "https://user:password@github.com/a/b", "https://github.com/a\\b", "https://github.com/a\nb",
      ...(key === "github" ? ["https://github.com.example.org/a/b", "https://github.com/"] : []),
    ]) {
      data.fields[key] = invalid;
      for (const action of ["draft", "publish"])
        assert.throws(() => mutate(store, { ...request, action }), InputError, invalid);
      assert.equal(projectSchema.shape[key].safeParse(invalid).success, false);
      entry.live!.fields[key] = invalid;
      assert.equal(projectSite(store).projects[0][key], undefined);
    }
    data.fields[key] = "";
  }
});
