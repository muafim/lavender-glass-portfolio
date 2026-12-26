import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
const baseURL = "http://127.0.0.1:3459";
const instance = process.env.CMS_TEST_INSTANCE ?? "qa" + randomBytes(6).toString("hex");
if (!/^qa[a-f0-9]{12}$/.test(instance)) throw Error("Expected an isolated test database.");
process.env.CMS_TEST_INSTANCE = instance;
export default defineConfig({
  testDir: "cms-tests",
  outputDir: "review/cms-results",
  workers: 1,
  timeout: 180000,
  expect: { timeout: 15000 },
  use: { baseURL, reducedMotion: "reduce", browserName: "chromium", actionTimeout: 15000 },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3459",
    url: baseURL,
    env: { CONTENT_BACKEND: "sqlite", CMS_INSTANCE: instance, CONTACT_PROVIDER: "", SITE_URL: "" },
    timeout: 120000,
  },
  reporter: "list",
});
