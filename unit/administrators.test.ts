import test from "node:test";
import assert from "node:assert/strict";
import { administrators } from "../src/cms/administrators";
import { setPublicDestination } from "../src/cms/contact";
import { seed } from "../src/cms/seed";
import { publicEmail } from "../src/content/contact-email";

test("a stale contact export maps both versions without changing draft content or other fields", async () => {
  const { mutate } = await import("../src/cms/repository");
  const store = seed();
  const entry = store.entries.find((e) => e.kind === "contact")!;
  entry.status = "draft";
  entry.work.fields.title = "Keep my unpublished edit";
  const original = structuredClone(store);
  for (const version of [entry.live!, entry.work]) version.fields.email = administrators[0].email;
  assert.throws(
    () => mutate(store, { kind: entry.kind, id: entry.id, action: "publish", revision: 0, data: entry.work }),
    /address is fixed/,
  );
  assert.ok(setPublicDestination(store));
  assert.deepEqual(store, original);
  assert.equal(setPublicDestination(store), false);
  mutate(store, { kind: entry.kind, id: entry.id, action: "publish", revision: 0, data: entry.work });
  assert.equal(entry.live!.fields.email, publicEmail);
});
