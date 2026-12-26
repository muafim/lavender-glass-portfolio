import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { blank, projectLinkFields, type Store } from "../src/cms/model";
import { mutate } from "../src/cms/repository";
import { projectSite } from "../src/cms/site";
import { encode, type SupabaseRepository } from "../src/cms/supabase";

// Only run against a verified staging snapshot or a disposable local fixture.
export async function checkProjectLinks(editor: SupabaseRepository, visitor: SupabaseRepository, source: Store) {
  const store = structuredClone(source);
  const kind = "projects";
  const projects = store.entries.filter(e => e.kind === kind);
  const data = blank(kind, projects.length + 1);
  const slug = "staging-check-" + randomUUID();
  Object.assign(data.fields, {
    slug, title: "Temporary staging verification", category: "Test", stack: "Test",
    summary: "Temporary link check", overview: "Temporary link check",
    github: "https://github.com/example/staging-check", documentUrl: "https://example.org/report.pdf",
    presentationUrl: "http://example.org/slides.pptx", demo: "https://example.org/demo",
  });
  data.gallery = [structuredClone(projects[0].live!.gallery[0])];
  const id = mutate(store, { action: "draft", data, kind, revision: store.revision });
  const withoutProbe = (s: Store) => JSON.parse(JSON.stringify(encode({
    ...s, entries: s.entries.filter(e => e.id !== id),
  })));
  const baseline = withoutProbe(source);
  const check = (ok: unknown) => { if (!ok) throw Error("Project verification failed"); };
  const save = async () => {
    check(isDeepStrictEqual(withoutProbe(store), baseline));
    await editor.save(store);
  };
  const visible = async () => projectSite(await visitor.load()).projects.find(p => p.slug === slug);
  await save();
  try {
    const draft = (await editor.load(true)).entries.find(e => e.id === id);
    check(!await visible() && projectLinkFields.every(([key]) => draft?.work.fields[key] === data.fields[key]));
    for (const mode of ["all", "some", "none"]) {
      if (mode === "some") Object.assign(data.fields, { github: "", demo: "", documentUrl: "https://example.org/v2.pdf" });
      if (mode === "none") for (const [key] of projectLinkFields) data.fields[key] = "";
      mutate(store, { action: "publish", id, kind, data, revision: store.revision });
      await save();
      const published = await visible();
      check(published && projectLinkFields.every(([key]) => published[key] === (data.fields[key] || undefined)));
      console.log("PASS project links", mode);
    }
  } finally {
    // Optimistic revisions stop cleanup if another editor changed anything.
    mutate(store, { action: "archive", id, kind, revision: store.revision });
    await save();
    const hidden = !await visible();
    mutate(store, { action: "delete", id, kind, revision: store.revision });
    await save();
    const restored = await editor.load(true);
    check(hidden && !restored.entries.some(e => e.id === id) && isDeepStrictEqual(withoutProbe(restored), baseline));
    console.log("PASS staging project archived and removed, original graph restored");
  }
}
