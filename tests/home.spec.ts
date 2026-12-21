import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const anchors = ["about","expertise","skills","projects","approach","experience","education","organizations","certifications","contact"];
for (const [width, height] of [[1440,900],[768,660],[390,844],[360,800],[1024,768],[1920,1080]]) {
  test(`homepage at ${width}`, async ({ page }) => {
    const issues: string[] = [];
    page.on("pageerror", error => issues.push(error.message));
    page.on("response", response => { if (!response.ok() && response.status() >= 400) issues.push(response.url()); });
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, img => {
        img.loading = "eager";
        return img.decode();
      }));
    });
    for (const id of anchors) await expect(page.locator("#"+id)).toBeVisible();
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      clipped: [...document.querySelectorAll("main :is(h2,h3,p,a,button,li,label,input,textarea)")].filter(el => {
        const box = el.getBoundingClientRect();
        return box.width && (box.left < -1 || box.right > innerWidth+1 || el.scrollWidth > el.clientWidth+2);
      }).map(el => el.textContent),
      missing: [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].filter(el => !document.getElementById(el.hash.slice(1))).map(el => el.hash),
    }));
    if ([1440,768,390].includes(width)) {
      await page.screenshot({ path: `review/karina/${test.info().project.name}/home-${width}.png`, fullPage: true, animations: "disabled" });
      const scan = await new AxeBuilder({ page }).analyze();
      expect.soft(scan.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
    }
    expect(layout).toEqual({overflow:false, clipped:[], missing:[]});
    expect(issues).toEqual([]);
  });
}

test("header navigation, scroll tracking, calls to action and footer links", async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/");
  const nav = page.getByRole("navigation");
  for (const [name,id] of [["About","about"],["Skills","skills"],["Projects","projects"],["Experience","experience"],["Contact","contact"],["Home","home"]]) {
    const link = nav.getByRole("link",{name,exact:true});
    await link.click();
    await expect(page).toHaveURL(new RegExp("#"+id+"$"));
    await expect(link).toHaveAttribute("aria-current","location");
    const target = await page.locator("#"+id).boundingBox();
    expect(target!.y).toBeGreaterThanOrEqual(87);
  }
  for (const [name,id] of [["View My Work","projects"],["Let’s Talk","contact"],["Organizations","organizations"],["Credentials","certifications"],["Back to Top","home"]]) {
    await page.getByRole("link",{name,exact:true}).click();
    await expect(page).toHaveURL(new RegExp("#"+id+"$"));
    await expect(page.locator("#"+id)).toBeInViewport();
  }
  await expect(page.locator("header")).toHaveAttribute("data-scrolled","false");
});

test("skills disclosure and keyboard gallery", async ({ page }) => {
  await page.goto("/");
  const tiles = page.locator("#tool-list li");
  await expect(tiles).toHaveCount(8);
  await page.getByRole("button",{name:"View all skills"}).click();
  await expect(tiles).toHaveCount(13);
  await page.getByRole("button",{name:"Show fewer skills"}).click();
  await expect(tiles).toHaveCount(8);
  await page.getByRole("link",{name:/Air Quality Forecasting/}).click();
  await expect(page).toHaveURL(/air-quality-forecasting$/);
  const open = page.getByRole("button",{name:"Enlarge project image"});
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const scan = await new AxeBuilder({ page }).analyze();
  expect(scan.violations.map(v => v.id)).toEqual([]);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toContainText("2 / 2");
  await dialog.getByRole("button",{name:"Next"}).click();
  await expect(dialog).toContainText("1 / 2");
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
});

test("mobile supports direct anchors, disclosure and gallery navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#skills");
  await expect(page.locator("#skills")).toBeInViewport();
  await expect(page.locator("#tool-list li:visible")).toHaveCount(6);
  await page.getByRole("button", {name:"View all skills"}).click();
  await expect(page.locator("#tool-list li:visible")).toHaveCount(13);
  await page.getByRole("link", {name:/WORE/}).click();
  await page.getByRole("button", {name:"Enlarge project image"}).click();
  await page.getByRole("dialog").getByRole("button", {name:"Next"}).click();
  await expect(page.getByRole("dialog")).toContainText("2 / 2");
  await page.getByRole("button", {name:"Close gallery"}).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.goto("/#skills");
  await page.getByRole("link", {name:"Back to Top"}).click();
  await expect(page.locator("header")).toHaveAttribute("data-scrolled","false");
});

test("draft validates and copies only locally", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {writeText: async (text: string) => { document.body.dataset.draft = text; }},
    });
  });
  await page.goto("/");
  const requests: string[] = [];
  page.on("request", req => { if (req.method() !== "GET") requests.push(req.url()); });
  const copy = page.getByRole("button",{name:"Copy Draft"});
  await copy.click();
  await expect(page.getByRole("textbox",{name:/Message/})).toBeFocused();
  await page.getByLabel("Subject").fill("Demo");
  await page.getByLabel("Message (required)").fill("Preview only");
  await copy.click();
  await expect(page.getByRole("status")).toContainText("Draft copied");
  await expect(page.locator("body")).toHaveAttribute("data-draft","Demo\n\nPreview only");
  expect(requests).toEqual([]);
});

test("a pending clipboard request disables submission and retains the draft on failure", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {writeText: () => new Promise((_, reject) => {
        window.addEventListener("deny-copy", () => reject(new Error("Denied")), {once:true});
      })},
    });
  });
  await page.goto("/#contact");
  const message = page.getByLabel("Message (required)");
  const copy = page.getByRole("button",{name:"Copy Draft"});
  await message.fill("Local draft");
  await copy.click();
  await expect(copy).toBeDisabled();
  await expect(page.getByRole("status")).toContainText("Copying");
  await page.evaluate(() => window.dispatchEvent(new Event("deny-copy")));
  await expect(page.getByRole("status")).toContainText("Clipboard unavailable");
  await expect(copy).toBeEnabled();
  await expect(message).toHaveValue("Local draft");
});

test("CV experience timeline covers all nine roles, logos, accessibility and responsive layouts",async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/#experience");
  await expect(page.locator("#experience")).toHaveAttribute("data-experience-count","9");
  const cards=page.locator("#experience [data-experience]");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0).locator("h3")).toHaveText("HR Data Analyst Intern at Payroll & Management System");
  await expect(cards.nth(0)).toContainText("Sep 2026 – Present");
  await expect(cards.nth(1).locator("h3")).toHaveText("Research Assistant (Analyst)");
  await expect(cards.nth(2).locator("h3")).toHaveText("AI Product Manager Intern");
  await expect(page.getByRole("button",{name:"View All Experiences"})).toHaveAttribute("aria-expanded","false");
  const firstDetails=cards.first().locator("details");
  const disclosure=firstDetails.locator("summary");
  await disclosure.focus();
  await page.keyboard.press("Enter");
  await expect(firstDetails).toHaveAttribute("open","");
  await expect(firstDetails.getByText(/BOM yield/)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(firstDetails).not.toHaveAttribute("open","");

  await page.getByRole("button",{name:"View All Experiences"}).click();
  await expect(cards).toHaveCount(9);
  await expect(page.getByRole("button",{name:"Show Fewer Experiences"})).toHaveAttribute("aria-expanded","true");
  await expect(cards.nth(3).locator("h3")).toHaveText("Marketing Data Analyst Intern at Commercial & Customer Relations Department");
  await expect(cards.nth(8).locator("h3")).toHaveText("E-Numerator Freelance");
  await expect(cards.nth(4)).toContainText("Apr 2026 – Jun 2026");
  await expect(cards.nth(5)).toContainText("Aug 2025 – Dec 2025");
  await expect(cards.nth(8)).toContainText("Dec 2023 – Jan 2024");
  await expect(page.locator("#experience [data-logo-image]")).toHaveCount(9);
  await expect(page.locator("#experience [data-logo-fallback='true']")).toHaveCount(1);
  await expect(page.locator("#experience [data-logo-count='2']")).toHaveCount(1);
  await page.evaluate(async()=>{
    const images=[...document.querySelectorAll<HTMLImageElement>("#experience img[data-logo-image]")];
    await Promise.all(images.map(image=>{image.loading="eager";return image.decode();}));
  });
  const imagesOk=await page.locator("#experience img[data-logo-image]").evaluateAll(images=>images.every(img=>(img as HTMLImageElement).naturalWidth>0));
  expect(imagesOk).toBe(true);
  await cards.first().locator("summary").click();
  await expect(firstDetails).toHaveAttribute("open","");
  const desktopAudit=await new AxeBuilder({page}).analyze();
  expect(desktopAudit.violations.map(item=>({id:item.id,nodes:item.nodes.map(node=>({target:node.target,html:node.html,summary:node.failureSummary}))})),"Desktop accessibility audit details").toEqual([]);
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await page.screenshot({path:`review/karina/${test.info().project.name}/experience-full-1440.png`,fullPage:true,animations:"disabled"});
  await page.getByRole("button",{name:"Show Fewer Experiences"}).click();
  await expect(cards).toHaveCount(3);

  for(const [width,height] of [[360,800],[390,844],[768,700],[1024,768],[1440,900],[1920,1080]]) {
    await page.setViewportSize({width,height});
    const alreadyExpanded=page.getByRole("button",{name:"Show Fewer Experiences"});
    if(await alreadyExpanded.count()) await alreadyExpanded.click();
    const viewAll=page.getByRole("button",{name:"View All Experiences"});
    await viewAll.click();
    await expect(page.locator("#experience [data-experience]")).toHaveCount(9);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    expect(overflow,`horizontal overflow at ${width}px`).toBe(false);
    await page.locator("#experience [data-experience]").first().locator("summary").click();
    if(width===390) {
      const mobileAudit=await new AxeBuilder({page}).analyze();
      expect(mobileAudit.violations.map(item=>({id:item.id,nodes:item.nodes.map(node=>({target:node.target,html:node.html,summary:node.failureSummary}))})),"Mobile accessibility audit details").toEqual([]);
      await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
      await page.screenshot({path:`review/karina/${test.info().project.name}/experience-full-390.png`,fullPage:true,animations:"disabled"});
    }
    if(width===360||width===390||width===768||width===1024||width===1440||width===1920) {
      const broken=await page.locator("#experience img[data-logo-image]").evaluateAll(images=>images.some(img=>!(img as HTMLImageElement).complete||(img as HTMLImageElement).naturalWidth===0));
      expect(broken,`broken company logo at ${width}px`).toBe(false);
    }
    await page.getByRole("button",{name:"Show Fewer Experiences"}).click();
  }

  await expect(page.locator("#organizations details:not(#committees)")).toHaveCount(4);
  await expect(page.locator("#certifications article")).toHaveCount(7);
  await expect(page.locator("#publications article")).toHaveCount(2);
  await page.locator("#committees summary").click();
  await expect(page.locator("#committees li:visible")).toHaveCount(14);
  await page.getByRole("button",{name:"View all skills"}).click();
  await expect(page.locator("#skill-groups li:visible")).toHaveCount(23);
});
