import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const slugs = ["social-issue-case-mapping","operational-kudata-dashboard","waste-generation-distribution","indonesia-economic-dashboard","spatial-analysis","air-quality-forecasting","palm-oil-production-forecasting","mobile-phone-price-classification","wore","buyer"];
async function ready(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, image => {
      image.loading = "eager";
      return image.decode();
    }));
  });
}

for (const [width,height] of [[1440,900],[768,1024],[390,844],[360,800],[1024,768],[1920,1080]]) {
  test(`project archive and case study at ${width}`, async ({page}) => {
    test.setTimeout(90000);
    await page.setViewportSize({width,height});
    const errors:string[]=[];
    page.on("pageerror", e=>errors.push(e.message));
    page.on("console", m=>{if(m.type()==="error") errors.push(m.text());});
    page.on("response", r=>{if(r.status()>=400)errors.push(r.url());});
    for (const [name,path] of [["archive","/projects"],["case","/projects/air-quality-forecasting"]]) {
      await page.goto(path);
      await ready(page);
      await expect(page.locator("header[data-active=projects]")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content",/Karina Wahyu/);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
      const overflow = await page.evaluate(()=>[...document.querySelectorAll("main :is(a,h1,h2,button,li,input,dd,p)")].filter(el=>{
        const b=el.getBoundingClientRect();
        return b.width && (b.left < -1 || b.right > innerWidth+1 || el.scrollWidth > el.clientWidth+2);
      }).map(el=>el.textContent));
      expect.soft(overflow).toEqual([]);
      if ([1440,768,390].includes(width)) {
        await page.screenshot({path:`review/karina/${test.info().project.name}/${name}-${width}.png`,fullPage:true});
        const { violations } = await new AxeBuilder({page}).analyze();
        expect.soft(violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
  });
}

test("gallery controls wait for hydration before accepting input", async ({ page })=>{
  let release!: () => void;
  const scripts = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/*.js*", async route => {
    if (route.request().resourceType() === "script") await scripts;
    await route.continue();
  });
  const next = page.getByRole("button", {name:"Next", exact:true});
  try {
    await page.goto("/projects/spatial-analysis", {waitUntil:"commit"});
    await expect(next).toBeDisabled();
    await expect(page.getByRole("button",{name:"Enlarge project image"})).toBeDisabled();
  } finally {
    release();
  }
  await next.click();
  await expect(page.locator("figcaption")).toContainText("2 / 3");
});

test("each project opens its own study with descriptions, gallery and related work", async ({ page })=>{
  test.setTimeout(120000);
  for (const [i,slug] of slugs.entries()) {
    const path = "/projects/" + slug;
    for (const root of [2,5,8].includes(i) ? ["/","/projects"] : ["/projects"]) {
      await page.goto(root);
      const link = page.locator('main a[href="' + path + '"]');
      await expect(link).toHaveCount(1);
      await link.click();
      await expect(page).toHaveURL(new RegExp(path+"$"));
      await expect(page.getByText("Results & Evaluation",{exact:false})).toBeVisible();
      await expect(page.getByText("Portfolio · page "+(i+13))).toBeVisible();
      expect(await page.locator("article section").count()).toBeGreaterThanOrEqual(5);
      await expect(page.locator("aside a")).toHaveCount(2);
      await expect(page.locator('aside a[href="' + path + '"]')).toHaveCount(0);
      const next=page.getByRole("button",{name:"Next"});
      if (await next.count()) {
        await next.click();
        await expect(page.locator("figcaption")).toContainText("2 /");
      }
    }
  }
});

test("combined filters, reset, reload and back navigation",async ({page})=>{
  await page.goto("/projects");
  const input = page.getByRole("searchbox");
  const cards = page.locator('main a[href^="/projects/"]');
  await expect(cards).toHaveCount(10);
  for (const [category,total] of [["Dashboards",3],["Forecasting",3],["Machine Learning",1],["Spatial Analysis",1],["Product Design",2]] as const) {
    await page.getByRole("button",{name:category,exact:true}).click();
    await expect(cards).toHaveCount(total);
    await expect(cards.first()).toContainText(category);
  }
  await input.fill("PYTHON");
  await expect(page.getByText("No matching projects found")).toBeVisible();
  await page.getByRole("button",{name:"Reset filters"}).click();
  await expect(cards).toHaveCount(10);
  await input.fill("  python   SVM");
  await expect(cards).toHaveCount(1);
  await page.reload();
  await expect(cards).toHaveCount(1);
  await cards.first().click();
  await page.goBack();
  await expect(cards).toHaveCount(1);
  await expect(input).toHaveValue("  python   SVM");
});

for(const [width,height] of [[1440,900],[768,1024],[390,844],[1920,1080]]) {
  test(`scroll spy, deep links and sticky clearance at ${width}`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto("/");
    await ready(page);
    for(const id of ["skills","experience","contact"]) {
      await page.locator("#"+id).evaluate(el=>el.scrollIntoView());
      await expect(page.locator("header[data-active]")).toHaveAttribute("data-active",id);
      const position = await page.evaluate(id=>({
        heading:document.querySelector("#"+id+" h2")!.getBoundingClientRect().top,
        bottom:document.querySelector("nav")!.getBoundingClientRect().bottom,
      }),id);
      expect(position.heading).toBeGreaterThan(position.bottom);
      if(width === 1440) await page.screenshot({path:`review/karina/${test.info().project.name}/nav-${id}.png`});
    }
    await page.goto("/projects/"+slugs[0]);
    if(width < 760) await page.getByRole("button",{name:"Open menu"}).click();
    await page.getByRole("navigation").getByRole("link",{name:"Skills"}).click();
    await expect(page).toHaveURL(/\/#skills$/);
    await expect(page.locator("header[data-active]")).toHaveAttribute("data-active","skills");
  });
}

test("local build is excluded from discovery, unknown projects return 404", async ({request})=>{
  expect((await request.get("/projects/unknown-project")).status()).toBe(404);
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain("<loc>");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect((await request.get("/icon.svg")).ok()).toBeTruthy();
});

test("contact endpoint rejects invalid, bot and unconfigured delivery requests",async({request})=>{
  const data = {name:"Test",email:"test@example.invalid",subject:"Test",message:"Test only"};
  for (const payload of [{...data,website:"spam"},{...data,email:"invalid"},{...data,message:" "}]) {
    expect((await request.post("/api/contact",{data:payload})).status()).toBe(422);
  }
  expect(await (await request.get("/")).text()).toContain("Email me directly");
  expect((await request.post("/api/contact",{data})).status()).toBe(503);
});

test("case study navigation follows related links and returns to the archive", async ({page}) => {
  await page.goto("/projects/" + slugs[0]);
  const link = page.locator("aside a").first();
  const path = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(path!);
  await page.getByRole("link",{name:/Back to Projects/}).click();
  await expect(page).toHaveURL("/projects");
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("scroll spy settles on the correct target with smooth motion enabled", async ({page}) => {
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.setViewportSize({width:768,height:1024});
  await page.goto("/");
  await ready(page);
  for(const [label,id] of [["Skills","skills"],["Experience","experience"],["Let’s Talk","contact"],["Home","home"]]) {
    await page.getByRole("navigation").getByRole("link",{name:label,exact:true}).click();
    await expect(page).toHaveURL(new RegExp("#"+id+"$"));
    await expect(page.locator("header[data-active]")).toHaveAttribute("data-active",id);
    await expect(page.locator("#"+id)).toBeInViewport();
  }
});

test("production disables local editor, authentication, uploads and private media", async ({request}) => {
 test.skip(Boolean(process.env.PREVIEW_DEV), "Production server check")
 for(const route of ["/admin/login","/admin/profile","/admin","/admin/site","/api/media/studio","/api/media/avatar"]){
 const res=await request.get(route)
 expect([404,307,200]).toContain(res.status())
 if(res.status()===200){
 const body=await res.text()
 expect(body).toMatch(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_REDIRECT;|Page not found/i)
 expect(body).not.toMatch(/Portfolio Administrator|Email address|Draft saved|studio.webp/)
 }
 }
 for(const operation of ["auth","upload","content"])expect((await request.post("/api/admin/"+operation,{data:{}})).status()).toBe(404)
})
