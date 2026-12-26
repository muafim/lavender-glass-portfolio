import { chromium, expect, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { localApi } from "./test-api";

// Run only after a Supabase-mode build. Local-only test endpoints exercise SSR cookies,
// the real Next handlers and the SDK. The fixture does not deliver email.
export async function browserSmoke(
  api: Awaited<ReturnType<typeof localApi>>,
  checkProjectPublish?: (post: (body: Record<string, unknown>) => Promise<number>, page: Page) => Promise<void>,
) {
  for (const file of readdirSync(".next/static", { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".js")) continue;
    const js = readFileSync(join(".next/static", file), "utf8");
    assert.ok(
      !/sb_secret_|sb_publishable_|SUPABASE_SERVICE_ROLE_KEY|CMS_MIGRATION_EMAIL|portfolio_commit|nyambik132|Muhammad Firdaus/.test(
        js,
      ),
      "Unexpected server configuration in " + file,
    );
  }
  console.log("PASS static browser bundles contain no Supabase key or private RPC markers");
  const base = "http://127.0.0.1:3461";
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3461"],
    {
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "production",
        SITE_URL: "https://portfolio.invalid",
        CONTENT_BACKEND: "supabase",
        VERCEL: "",
        VERCEL_ENV: "",
        CONTACT_PROVIDER: "",
        RESEND_API_KEY: "",
        NEXT_PUBLIC_SUPABASE_URL: api.url,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: api.key,
      },
    },
  );
  server.stderr.on("data", (chunk) => {
    const line = String(chunk).split("\n")[0];
    if (/Error|Exception/.test(line)) console.error("Next runtime error", line.split(":")[0].slice(0, 45));
  });
  try {
    await expect
      .poll(
        async () => {
          assert.equal(server.exitCode, null);
          try {
            return (await fetch(base + "/admin/login")).ok;
          } catch {
            return false;
          }
        },
        { timeout: 30000 },
      )
      .toBe(true);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({
        baseURL: base,
        viewport: { width: 1440, height: 1000 },
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(12000);
      const req = page.context().request;
      await page.goto("/admin/profile");
      const apiHeaders = { "x-kw-cms": "1", origin: base };
      assert.equal((await req.post("/api/admin/content", { data: {}, headers: apiHeaders })).status(), 401);
      await expect(page).toHaveURL(/admin\/login/);
      const login = async (email: string) => {
        await page.getByLabel("Email address").fill(email);
        await page.getByLabel("Password", { exact: true }).fill(api.pass(email));
        await page.getByRole("button", { name: "Sign In" }).click();
      };
      await login("member@example.invalid");
      await expect(page.locator(".cms [role=alert]")).toBeVisible();
      await login(api.adminMail);
      await expect(page.getByText("Dashboard Overview")).toBeAttached();
      assert.equal(
        (
          await req.post("/api/admin/content", {
            data: {},
            headers: { ...apiHeaders, origin: "https://untrusted.invalid" },
          })
        ).status(),
        403,
      );
      const cookies = await page.context().cookies();
      const session = cookies.find((c) => c.httpOnly && c.name.endsWith("-auth-token"));
      assert.ok(session && session.value.startsWith("base64-"));
      // Advance the local fixture's recorded session expiry to exercise the SSR refresh exchange.
      const payload = JSON.parse(Buffer.from(session.value.slice(7), "base64url").toString());
      payload.expires_at = 1;
      await page
        .context()
        .addCookies([
          { ...session, value: "base64-" + Buffer.from(JSON.stringify(payload)).toString("base64url") },
        ]);
      await page.reload();
      await expect(page.getByText("Dashboard Overview")).toBeAttached();
      assert.ok(api.refreshes() > 0);
      assert.ok((await page.context().cookies()).some((c) => c.httpOnly && c.name.startsWith("sb-")));
      console.log(
        "PASS Supabase SDK with loopback Auth fixture, blocked non-admin, login, session persistence and refresh",
      );
      const second = await browser.newPage({ baseURL: base });
      const signIn = async (target: typeof page, email: string) => {
        await target.goto("/admin/login");
        await target.getByLabel("Email address").fill(email);
        await target.getByLabel("Password", { exact: true }).fill(api.pass(email));
        await target.getByRole("button", { name: "Sign In" }).click();
        await expect(target.getByText("Dashboard Overview")).toBeAttached();
      };
      await signIn(second, api.secondMail);
      await expect(second.locator("header .user")).toContainText("Karina Wahyu Sri Utami");
      await expect(page.locator("header .user")).toContainText("Muhammad Firdaus Mu'afi");
      if (checkProjectPublish)
        await checkProjectPublish(async (data) =>
          (await req.post("/api/admin/content", { data, headers: apiHeaders })).status(), page);
      await page.goto("/admin/about");
      await page.getByLabel("Section heading").fill("Preview heading");
      await page.getByRole("button", { name: "Save as Draft" }).click();
      await expect(page.getByRole("status")).toContainText("Draft saved");
      const text = async (path: string) => (await req.get(path)).text();
      assert.ok(!(await text("/")).includes("Preview heading"));
      assert.ok((await text("/admin/site")).includes("Preview heading"));
      await page.getByRole("button", { name: "Save & Publish" }).click();
      await expect(page.getByRole("status")).toContainText("Published.");
      assert.ok((await text("/")).includes("Preview heading"));
      assert.ok(!(await text("/projects")).includes("Private draft"));
      assert.ok(!(await text("/projects/social-issue-case-mapping")).includes("Private draft"));
      const links = [...(await text("/sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)];
      assert.equal(links.length, 12);
      for (const [, url] of links) {
        const html = await text(new URL(url).pathname);
        const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
        assert.ok(canonical, "Missing canonical for " + url);
        assert.equal(new URL(canonical).href, url);
        assert.ok(!html.includes("Private draft"));
        assert.ok(!/nyambik132|Muhammad Firdaus|portfolio_private|actor_email/i.test(html));
        if (new URL(url).pathname.startsWith("/projects/")) {
          assert.ok(html.includes("All Case Studies"));
          assert.doesNotMatch(html, />(?:View Repository|Project Document|Presentation \/ PPT|Live Demo) /);
        }
        if (new URL(url).pathname === "/")
          assert.equal(html.split('href="mailto:' + api.secondMail + '"').length - 1, 2);
      }
      assert.ok((await text("/robots.txt")).includes("https://portfolio.invalid/sitemap.xml"));
      await page.goto("/");
      for (const width of [1440, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            [...document.images].map((i) => {
              i.loading = "eager";
              return i.decode();
            }),
          );
        });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await expect(page.locator("#experience img").first()).toHaveAttribute("src", /api\/media\//);
      }
      await page.goto("/projects/social-issue-case-mapping");
      await expect(page.locator("h1")).toHaveText("Social Issue Case Mapping");
      console.log(
        "PASS SSR draft isolation, publication, public media, gallery route, sitemap, robots and 3 widths",
      );
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto("/admin/account");
      await expect(page.locator('input[name="email"]')).toHaveValue(api.adminMail);
      await page.getByRole("button", { name: "Sign Out", exact: true }).click();
      await page.waitForURL("**/admin/login");
      await page.goto("/auth/callback?code=expired");
      await expect(page).toHaveURL(/forgot-password\?expired=1/);
      await expect(page.locator(".cms [role=alert]")).toContainText("expired");
      await second.reload();
      await expect(second.getByText("Dashboard Overview")).toBeAttached();
      await second.getByRole("button", { name: "Sign Out", exact: true }).click();
      await second.waitForURL("**/admin/login");
      const users = [
        [page, api.adminMail],
        [second, api.secondMail],
      ] as const;
      for (const [target, email] of users) {
        await target.goto("/admin/forgot-password");
        await target.getByLabel("Email address").fill(email);
        await target.getByRole("button", { name: "Request Reset" }).click();
        await expect(target.getByRole("status")).toContainText("inbox");
        assert.equal(api.redirect(), base + "/auth/callback");
      }
      for (const [target, email] of users) {
        const updated = api.pass(email) + "A";
        await target.goto("/auth/callback?code=" + api.code(email));
        await expect(target).toHaveURL(/admin\/reset-password/);
        await target.getByLabel("New password", { exact: true }).fill(updated);
        await target.getByLabel("Confirm new password").fill(updated);
        await target.getByRole("button", { name: "Update Password" }).click();
        await expect(target.getByRole("status")).toContainText("successfully");
        assert.ok(api.pass(email) === updated);
        await target.goto("/admin/site");
        await expect(target).toHaveURL(/admin\/login/);
        await signIn(target, email);
      }
      await page.reload();
      await expect(page.getByText("Dashboard Overview")).toBeAttached();
      await second.close();
      console.log(
        "PASS two independent sessions, concurrent recovery challenges, password updates and re-login",
      );
    } finally {
      await browser.close();
    }
  } finally {
    if (server.exitCode === null) {
      const end = once(server, "exit");
      server.kill();
      await end;
    }
  }
}
