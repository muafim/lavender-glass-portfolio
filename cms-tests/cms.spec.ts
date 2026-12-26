import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { seed } from "../src/cms/seed";
import AxeBuilder from "@axe-core/playwright";
const base = "http://127.0.0.1:3459";
const email = "karinawys24@gmail.com";
function cli(command: string, address = email) {
  return execFileSync(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "scripts/cms.ts", command, address],
    {
      env: { ...process.env, NODE_ENV: "development", CMS_INSTANCE: process.env.CMS_TEST_INSTANCE },
      encoding: "utf8",
    },
  )
    .trim()
    .split("\n")
    .at(-1)!;
}
let password = "";
test.describe.configure({ mode: "serial" });
test.beforeAll(() => {
  password = cli("setup");
  if (!password || password.startsWith("Already configured")) throw Error("Use a fresh test instance");
});
async function shot(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight).map((i) => i.decode()),
    );
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBeTruthy();
  await page.screenshot({ path: "review/cms/" + name + ".png", animations: "disabled", caret: "initial" });
}
async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByText("Dashboard Overview")).toBeAttached();
}
test("local authorization and password recovery", async ({ page, request }) => {
  for (const url of ["/admin", "/admin/projects", "/admin/site"]) {
    await page.goto(url);
    await expect(page).toHaveURL(/admin\/login/);
  }
  expect((await request.get("/api/media/studio")).status()).toEqual(404);
  expect(
    (
      await request.post("/api/admin/content", { headers: { origin: base, "x-kw-cms": "1" }, data: {} })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/admin/auth", {
        headers: { origin: "https://example.invalid", "x-kw-cms": "1" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  await page.setViewportSize({ width: 1440, height: 960 });
  await shot(page, "01-login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot Password" })).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await shot(page, "02-forgot");
  await page.getByRole("button", { name: "Request Reset" }).click();
  await page.getByText("Enter recovery code").click();
  await expect(page.getByLabel("Recovery code")).toBeVisible();
  await shot(page, "03-reset");
  await page.getByLabel("Recovery code").fill(cli("recovery"));

  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm new password").fill(password);
  await page.getByRole("button", { name: "Update Password" }).click();
  await expect(page.getByRole("status")).toContainText("successfully");
  await login(page);
  await page.getByRole("button", { name: "Sign Out", exact: true }).click();
  await expect(page).toHaveURL(/admin\/login/);
  await page.goto("/admin/profile");
  await expect(page).toHaveURL(/admin\/login/);
});
test("Stitch screens, keyboard, responsive layout and dialog states", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 130));
  });
  await page.setViewportSize({ width: 1440, height: 1040 });
  await login(page);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1040 });
    await shot(page, "dashboard-" + width);
    if (width < 1000) {
      await page.getByLabel("Open navigation").click();
      await shot(page, "drawer-" + width);
      await page.keyboard.press("Escape");
      await expect(page.getByLabel("Open navigation")).toBeFocused();
    }
  }
  await page.setViewportSize({ width: 1440, height: 1080 });
  for (const [i, route] of [
    "",
    "profile",
    "about",
    "expertise",
    "skills",
    "projects",
    "projects/projects-3/edit",
    "experience",
    "experience/experience-1/edit",
    "education",
    "education/education-1/edit",
    "organizations",
    "organizations/organizations-1/edit",
    "certifications",
    "certifications/certifications-1/edit",
    "publications",
    "publications/publications-1/edit",
    "media",
    "contact",
    "settings",
    "preview",
    "account",
  ].entries()) {
    await page.goto("/admin/" + route);
    await expect(page.locator(".bar")).toBeVisible();
    if (route === "preview") await expect(page.frameLocator("iframe").locator("h1")).toBeVisible();
    await shot(page, String(i + 1).padStart(2, "0") + "-" + (route.replaceAll("/", "-") || "overview"));
    if (["", "projects", "profile"].includes(route)) {
      const issues = (await new AxeBuilder({ page }).analyze()).violations;
      expect.soft(issues.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
    }
    if (route === "projects") {
      await page.getByRole("button", { name: "Delete", exact: true }).first().click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await shot(page, "29-delete");
      await page.keyboard.press("Escape");
      await page.getByLabel("Filter list").fill("no such item");
      await shot(page, "12-empty");
      await page.getByText("Reset Filters").click();
      await expect(page.locator("tbody tr")).toHaveCount(10);
    }
    if (route === "media") {
      await page.getByRole("button", { name: "Upload Media" }).click();
      await shot(page, "24-upload");
    }
    if (route === "projects/projects-3/edit") {
      await page.getByText("Gallery & Links").click();
      await shot(page, "11-gallery");
      await page.getByText("Case Study Details").click();
      for (const width of [768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await shot(page, "editor-" + width);
      }
      await page.setViewportSize({ width: 1440, height: 1080 });
      await page.getByLabel("Project title").fill("Unsaved");
      await page.getByText("Cancel", { exact: true }).click();
      await shot(page, "30-unsaved");
      await page.getByText("Keep Editing").click();
      await expect(page.getByLabel("Project title")).toHaveValue("Unsaved");
      await page.getByText("Cancel", { exact: true }).click();
      await page.getByText("Discard Changes").click();
      await page.waitForURL("**/admin/projects");
    }
  }
  expect(errors).toEqual([]);
});
test("private drafts, hero mask, publishing and public sync", async ({ page, request }) => {
  await login(page);
  await page.goto("/admin/profile");
  await page.getByLabel("Display name").fill("Karina Wahyu Sri Utami");
  await page.getByText("Use studio portrait").click();
  await page.getByText("Save as Draft").click();
  await expect(page.getByRole("status")).toContainText("Draft saved");
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Karina Wahyu Sri Utami");
  expect(await (await request.get("/")).text()).not.toContain("/api/media/studio");
  await page.goto("/admin/preview");
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("h1")).toHaveText("Karina Wahyu Sri Utami");
  await shot(page, "27-preview");
  await page.goto("/admin/site");
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page
      .locator("figure img")
      .first()
      .evaluate((i) => (i as HTMLImageElement).decode());
    await shot(page, "studio-" + width);
  }
  await page.goto("/admin/profile");
  await page.getByLabel("Display name").fill("Published profile");
  await page.getByText("Save & Publish").click();
  await page.getByText("Publish Portrait").click();
  await expect(page.getByRole("status")).toContainText("Published locally");
  expect((await request.get("/api/media/studio")).ok()).toBeTruthy();
  expect(await (await request.get("/")).text()).toContain("Published profile");
  await page.goto("/admin/experience/experience-1/edit");
  await page.getByLabel("Job title").fill("Updated role");
  await page.getByText("Save & Publish").click();
  await expect(page.getByRole("status")).toContainText("Published");
  await page.goto("/");
  await expect(page.locator("#experience h3").first()).toHaveText("Updated role");
  await expect(page.locator("#experience img").first()).toHaveAttribute("src", /bumi-menara/);
});
test("project CRUD, upload, private selection, slug redirects and archived routes", async ({
  page,
  request,
}) => {
  await login(page);
  await page.goto("/admin/projects/new");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByLabel("Project title").fill("QA project");
  await page.getByLabel("URL slug").fill("bad slug");
  await button("Save as Draft").click();
  await expect(page.locator(".cms [role=alert]")).toContainText("lowercase");
  await shot(page, "31-validation");
  await page.getByLabel("URL slug").fill("qa-project");
  await page.getByLabel("Category", { exact: false }).fill("Research");
  await page.getByLabel("Summary").fill("Only visible in preview");
  await page.getByLabel("Technologies").fill("SQL");
  await page.getByLabel("Overview *", { exact: true }).fill("Test overview");
  await button("Select Cover Image").click();
  await button("Upload Media").click();
  await page.getByLabel("Choose file").setInputFiles("public/images/karina-social.png");
  await page.getByLabel("Alt text", { exact: true }).fill("Test photo");
  await button("Upload & Select").click();
  const src = await page.locator(".live img").getAttribute("src");
  expect((await request.get(src!)).status()).toBe(404);
  await button("Save as Draft").click();
  await page.waitForURL(/\/edit$/);
  const url = page.url();
  await page.goto("/admin/site/projects/qa-project");
  await expect(page.locator("h1")).toHaveText("QA project");
  expect(await (await request.get("/projects")).text()).not.toContain("qa-project");
  await page.goto(url);
  await button("Save & Publish").click();
  await expect(page.getByRole("status")).toContainText("Published");
  expect((await request.get(src!)).ok()).toBeTruthy();
  expect(await (await request.get("/projects/qa-project")).text()).toContain("Test overview");
  await page.getByLabel("URL slug").fill("qa-renamed");
  await button("Save & Publish").click();
  await button("Publish & Redirect").click();
  await expect(page.getByRole("status")).toContainText("Published");
  const res = await request.get("/projects/qa-project", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  await button("Duplicate").click();
  await expect(page.locator(".cms.shell:not([inert])")).toBeVisible();
  await expect(page.getByLabel("Project title")).toHaveValue("QA project (copy)");
  await button("Delete").click();
  await page.getByRole("alertdialog").getByText("Delete", { exact: true }).click();
  await page.waitForURL("**/admin/projects");
  await page.goto(url);
  await button("Archive").click();
  await page.getByRole("alertdialog").getByText("Archive", { exact: true }).click();
  await page.waitForURL("**/admin/projects");
  expect((await request.get(src!)).status()).toBe(404);
  expect((await request.get("/projects/qa-renamed")).status()).toBe(404);
});

test("project links persist across reloads and only published URLs appear on case studies", async ({ page }) => {
  await login(page);
  const project = seed().entries.find(e => e.id === "projects-1")!;
  const path = "/projects/" + project.work.fields.slug;
  const editor = "/admin/projects/" + project.id + "/edit";
  const links = [
    ["GitHub Repository URL", "View Repository", "https://github.com/example/analysis"],
    ["Project Document URL", "Project Document", "https://example.org/report.pdf?x=1&lang=en"],
    ["Presentation / PPT URL", "Presentation / PPT", "http://example.org/deck.pptx"],
    ["Live Demo URL", "Live Demo", "https://example.org/demo#charts"],
  ];
  const field = (label: string) => page.getByLabel(label, { exact: true });
  async function edit() {
    await page.goto(editor);
    await page.getByRole("button", { name: "Gallery & Links" }).click();
  }
  async function publish() {
    await page.getByRole("button", { name: "Save & Publish" }).click();
    await expect(page.getByRole("status")).toContainText("Published");
  }
  async function check(values: string[], preview = false) {
    await page.goto((preview ? "/admin/site" : "") + path);
    const article = page.locator("main > article");
    await expect(article.getByRole("link", { name: "All Case Studies" })).toBeVisible();
    for (const [i, [, name]] of links.entries()) {
      const button = article.getByRole("link", { name, exact: true });
      if (!values[i]) {
        await expect(button).toHaveCount(0);
        continue;
      }
      await expect(button).toHaveAttribute("href", values[i]);
      await expect(button).toHaveAttribute("target", "_blank");
      await expect(button).toHaveAttribute("rel", "noopener noreferrer");
    }
  }
  await edit();
  await field(links[1][0]).fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Save as Draft" }).click();
  await expect(page.locator(".cms [role=alert]")).toContainText("HTTP or HTTPS");
  for (const [label, , url] of links) await field(label).fill(url);
  await page.getByRole("button", { name: "Save as Draft" }).click();
  await expect(page.getByRole("status")).toContainText("Draft saved");
  const all = links.map(([, , url]) => url);
  await check([]);
  await check(all, true);
  await edit();
  for (const [label, , url] of links) await expect(field(label)).toHaveValue(url);
  await field("Live Demo URL").scrollIntoViewIfNeeded();
  await shot(page, "project-links-editor");
  await publish();
  await check(all);
  for (const width of [1440, 768, 360]) {
    await page.setViewportSize({ width, height: 850 });
    await page.getByRole("link", { name: "View Repository" }).evaluate(link =>
      link.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await shot(page, "project-links-" + width);
  }
  await edit();
  const some = ["", "https://example.org/revised.pdf", "", all[3]];
  for (const [i, [label]] of links.entries()) await field(label).fill(some[i]);
  await publish();
  await check(some);
  await edit();
  for (const [label] of links) await field(label).clear();
  await publish();
  await check([]);
  await edit();
  for (const [label] of links) await expect(field(label)).toHaveValue("");
});

test("each module publishes through the authenticated API and updates public HTML and metadata", async ({
  page,
  request,
}) => {
  await login(page);
  const client = page.context().request;
  const headers = { origin: base, "x-kw-cms": "1" };
  const initial = seed();
  const revisionResponse = await client.post("/api/admin/content", {
    headers,
    data: { action: "duplicate", id: "expertise-1", kind: "expertise", revision: -1 },
  });
  expect(revisionResponse.status()).toBe(422);
  const editor = await page.goto("/admin/about");
  expect(editor?.ok()).toBeTruthy();
  const [result] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/admin/content")),
    page.getByText("Save as Draft").click(),
  ]);
  let { store } = await result.json();
  for (const kind of [
    "about",
    "skills",
    "expertise",
    "education",
    "organizations",
    "committees",
    "certifications",
    "publications",
    "contact",
    "settings",
  ]) {
    const { work: data, id } = initial.entries.find((e) => e.kind === kind)!;
    data.fields.title = "Updated " + kind;
    if (kind === "settings")
      Object.assign(data.fields, {
        seoTitle: "Updated title",
        meta: "Updated metadata",
        footer: "Updated footer",
        favicon: "/images/karina-social.png",
      });
    const res = await client.post("/api/admin/content", {
      headers,
      data: { action: "publish", revision: store.revision, id, kind, data },
    });
    expect(res.ok(), kind).toBeTruthy();
    store = (await res.json()).store;
  }
  await page.goto("/");
  await expect(page).toHaveTitle("Updated title");
  await expect(page.locator("meta[name=description]")).toHaveAttribute("content", "Updated metadata");
  await expect(page.locator('link[rel="icon"]').last()).toHaveAttribute("href", "/images/karina-social.png");
  for (const kind of [
    "about",
    "skills",
    "expertise",
    "education",
    "organizations",
    "committees",
    "certifications",
    "publications",
    "contact",
    "footer",
  ]) {
    await expect(page.locator(kind === "footer" ? "footer" : "#" + kind)).toContainText("Updated " + kind);
  }
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<loc>");
  const { id, work: data } = initial.entries.find((e) => e.kind === "contact")!;
  await expect(page.locator('a[href="mailto:karinawys24@gmail.com"]')).toHaveCount(2);
  expect(await page.content()).not.toContain("nyambik132");
  data.fields.visible = "";
  expect(
    (
      await client.post("/api/admin/content", {
        headers,
        data: { action: "publish", revision: store.revision, id, kind: "contact", data },
      })
    ).ok(),
  ).toBeTruthy();
  expect(await (await request.get("/")).text()).not.toContain(data.fields.email);
});

test("a failed save can be retried, reseeding keeps edits and account revocation closes access", async ({
  page,
}) => {
  await login(page);
  await page.goto("/admin/about");
  const heading = page.getByLabel("Section heading");
  await heading.fill("Retained draft");
  await page.route("**/api/admin/content", (route) => route.abort("failed"), { times: 1 });
  await page.getByRole("button", { name: "Save as Draft" }).click();
  await expect(page.locator(".cms [role=alert]")).toBeVisible();
  await expect(heading).toHaveValue("Retained draft");
  await shot(page, "31-save-error");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("status")).toContainText("Draft saved");
  cli("seed");
  await page.reload();
  await expect(heading).toHaveValue("Retained draft");

  await page.goto("/admin/account");
  await page.getByLabel("Display name").fill("QA Editor");
  await page.getByLabel("Current password").fill(password);
  await page.getByRole("button", { name: "Update Account" }).click();
  await expect(page.locator("header .user")).toContainText("QA Editor");
  await page.getByRole("button", { name: "Sign Out of All Sessions" }).click();
  await page.waitForURL("**/admin/login");
  await page.goto("/admin/site");
  await expect(page).toHaveURL(/admin\/login/);
});
test("second local login and recovery cannot revoke the other administrator", async ({ browser }) => {
  const first = await browser.newContext({ baseURL: base });
  const second = await browser.newContext({ baseURL: base });
  const address = "nyambik132@gmail.com";
  const credentials = cli("setup", address);
  const post = (context: typeof first, data: object) =>
    context.request.post("/api/admin/auth", { headers: { origin: base, "x-kw-cms": "1" }, data });
  try {
    expect((await post(first, { action: "login", email, password })).ok()).toBeTruthy();
    expect(
      (await post(second, { action: "login", email: address, password: credentials })).ok(),
    ).toBeTruthy();
    expect((await post(second, { action: "forgot", email: address })).ok()).toBeTruthy();
    expect(
      (
        await post(second, { action: "reset", code: cli("recovery", address), password: credentials + "A" })
      ).ok(),
    ).toBeTruthy();
    expect((await second.request.get("/admin/site")).url()).toContain("/admin/login");
    expect((await first.request.get("/admin/site")).url()).toContain("/admin/site");
    expect(
      (await post(second, { action: "login", email: address, password: credentials + "A" })).ok(),
    ).toBeTruthy();
  } finally {
    await first.close();
    await second.close();
  }
});
