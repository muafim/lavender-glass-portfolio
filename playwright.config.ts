import { defineConfig } from "@playwright/test";

const port = 3418;
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests",
  workers: 2,
  timeout: 75000,
  expect: { timeout: 10000 },
  reporter: [["list"],["json",{outputFile:"test-results/suite.json"}]],
  projects: [
    { name:"chromium", use:{ browserName:"chromium" } },
    { name:"firefox", use:{ browserName:"firefox" } },
    { name:"webkit", use:{ browserName:"webkit" } },
  ],
  use: { baseURL, reducedMotion: "reduce" },
  webServer: {
    command: `npm run ${process.env.PREVIEW_DEV ? "dev" : "start"} -- --hostname 127.0.0.1 --port ${port}`,
    env: { CONTACT_PROVIDER:"", RESEND_API_KEY:"", CONTACT_FROM:"", CONTACT_TO:"" },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 100000,
  },
});
