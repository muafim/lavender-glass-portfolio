import test from "node:test";
import assert from "node:assert/strict";
import { backend, supabaseConfig, validateDeployment, authOrigin } from "../src/cms/backend";
import { options } from "../src/cms/ssr";
import { decode, encode } from "../src/cms/supabase";
import { seed } from "../src/cms/seed";
import { projectSite } from "../src/cms/site";
import { mutate } from "../src/cms/repository";
import { mediaKeys } from "../src/cms/model";

const hosted: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  VERCEL: "1",
  VERCEL_ENV: "production",
  CONTENT_BACKEND: "supabase",
  NEXT_PUBLIC_SUPABASE_URL: "https://project.invalid",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  SITE_URL: "https://site.invalid",
};

test("hosted builds must select Supabase explicitly, with the correct origin and keys", () => {
  validateDeployment(hosted);
  assert.equal(backend({ NODE_ENV: "development" }), "sqlite");
  assert.equal(backend({ NODE_ENV: "production" }), "source");
  assert.throws(() => backend({ NODE_ENV: "production", CONTENT_BACKEND: "sqlite" }));
  for (const field of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SITE_URL",
    "CONTENT_BACKEND",
  ]) {
    assert.throws(() => validateDeployment({ ...hosted, [field]: undefined }));
  }
  assert.throws(() => validateDeployment({ ...hosted, CONTENT_BACKEND: "source" }));
  assert.throws(() => validateDeployment({ ...hosted, NEXT_PUBLIC_SUPABASE_URL: "https://127.0.0.1" }));
  assert.throws(() =>
    validateDeployment({ ...hosted, NEXT_PUBLIC_SUPABASE_URL: "https://project.invalid/auth" }),
  );
});

test("only publishable or legacy anon credentials are accepted", () => {
  const legacy = (role: string) =>
    "test." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".fixture";
  for (const key of ["sb_secret_fixture", legacy("service_role"), legacy("authenticated")]) {
    assert.throws(() => supabaseConfig({ ...hosted, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }));
  }
  const key = legacy("anon");
  assert.equal(
    supabaseConfig({
      ...hosted,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
    }).key,
    key,
  );
});

test("callbacks bind to a trusted origin, with no production login on a preview host", () => {
  assert.equal(authOrigin("site.invalid", hosted), hosted.SITE_URL);
  assert.equal(authOrigin("untrusted.invalid", hosted), undefined);
  assert.equal(authOrigin("127.0.0.1:3000", hosted), undefined);
  assert.equal(authOrigin("127.0.0.1:3000", { NODE_ENV: "development" }), "http://127.0.0.1:3000");
  const preview = { ...hosted, VERCEL_ENV: "preview", VERCEL_URL: "fixture.invalid" };
  assert.equal(authOrigin("site.invalid", preview), undefined);
  assert.equal(authOrigin("fixture.invalid", preview), "https://fixture.invalid");
  assert.equal(
    authOrigin("staging.invalid", { ...preview, AUTH_PREVIEW_ORIGIN: "https://staging.invalid" }),
    "https://staging.invalid",
  );
});

test("SSR cookies are HTTP-only and session-only unless remembered, with explicit deletion preserved", () => {
  const cookie = options(true, false, { maxAge: 42, expires: new Date(), httpOnly: false });
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.secure, true);
  assert.equal(cookie.sameSite, "lax");
  assert.equal(cookie.maxAge, undefined);
  assert.equal(cookie.expires, undefined);
  assert.equal(options(true, true, { maxAge: 42 }).maxAge, 42);
  assert.equal(options(true, false, { maxAge: 0 }).maxAge, 0);
});

test("public decoding ignores private state and untrusted draft rows even beside a published row", () => {
  const store = seed();
  const entry = store.entries.find((e) => e.kind === "projects")!;
  const draft = structuredClone(entry.work);
  draft.fields.title = "Unpublished revision";
  mutate(store, { action: "draft", kind: "projects", id: entry.id, data: draft, revision: store.revision });
  for (const a of store.media) if (a.type === "image/svg+xml") a.type = "image/png";
  const result = decode(encode(store), false);
  assert.equal(result.media.length, 0);
  assert.equal(result.entries.length, store.entries.length);
  assert.equal(projectSite(result).projects[0].name, entry.live!.fields.title);
  assert.ok(!JSON.stringify(result).includes(draft.fields.title));
  for (const e of result.entries) {
    for (const key of mediaKeys(e.kind))
      if (e.live?.fields[key]) assert.match(e.live.fields[key], /^\/api\/media\//);
  }
});
