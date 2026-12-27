import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const [width, height] of [[1440,900],[768,660],[390,844],[360,800],[1024,768],[1920,1080]]) {
  test(`composition at ${width}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => { if (response.status() >= 400) errors.push(response.url()); });
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await (document.querySelector("figure img") as HTMLImageElement).decode();
      await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    });
    await expect(page.getByRole("heading", {level: 1})).toHaveText("Karina Wahyu");
    await expect(page.locator("figure img")).toBeVisible();
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(page.getByRole("img",{name:/Karina Wahyu in/})).toBeVisible();
    const result = await page.evaluate(() => {
      const nav = document.querySelector("nav")!;
      const controls = [...nav.querySelectorAll("button,a")].filter(el => el.clientWidth);
      const name = document.querySelector("h1")!;
      const frame = document.querySelector("figure")!;
      return {
        loaded: document.images[0].naturalWidth > 0 && Array.from(document.fonts).some(font => font.status === "loaded" && font.family.toLowerCase().includes("jakarta")),
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        wrap: controls.some(el => el.getBoundingClientRect().height > nav.clientHeight),
        overlap: name.getBoundingClientRect().bottom > frame.getBoundingClientRect().top &&
          name.getBoundingClientRect().right > frame.getBoundingClientRect().left,
      };
    });
    if ([1440,768,390].includes(width)) {
      await page.screenshot({ path: `review/karina/${test.info().project.name}/hero-${width}.png`, animations: "disabled" });
    }
    expect(result).toEqual({ loaded:true, overflow:false, wrap:false, overlap:false });
    expect(errors).toEqual([]);
  });
}

test("work experience logos remain aligned without decorative timeline lines", async ({page}) => {
  for (const width of [1440,768,390]) {
    await page.setViewportSize({width,height:900});
    await page.goto("/");
    const experience = page.locator("#experience");
    await expect(experience.getByRole("heading",{name:"Work Experience"})).toBeVisible();
    await experience.scrollIntoViewIfNeeded();
    await expect.poll(async () => experience.locator("img").evaluateAll(nodes =>
      nodes.length > 0 && nodes.every(node => {
        const image = node as HTMLImageElement;
        return image.complete && image.naturalWidth > 0;
      }),
    ), {timeout:15000}).toBe(true);
    const images = await experience.locator("img").evaluateAll(nodes => nodes.map(node => {
      const image = node as HTMLImageElement;
      return {src:image.getAttribute("src"), loaded:image.complete && image.naturalWidth > 0};
    }));
    expect(images.length).toBeGreaterThan(0);
    expect(images.every(image => image.loaded),JSON.stringify(images)).toBe(true);
    const result = await experience.evaluate(section => {
      const list = section.querySelector<HTMLElement>('[class*="experienceList"]')!;
      const items = [...section.querySelectorAll<HTMLElement>('[class*="experienceItem"]')];
      const logos = [...section.querySelectorAll<HTMLElement>('[class*="companyLogo"]')];
      return {
        count: items.length,
        connector: getComputedStyle(list,"::before").content,
        dividers: items.map(item => getComputedStyle(item).borderTopStyle),
        logos: logos.map(logo => {
          const rect = logo.getBoundingClientRect();
          return {visible: rect.width > 0 && rect.height > 0, aligned: rect.left < section.getBoundingClientRect().right};
        }),
      };
    });
    expect(result.count).toBe(3);
    expect(result.connector).toBe("none");
    expect(result.dividers).toEqual(["none","none","none"]);
    expect(result.logos.every(logo => logo.visible && logo.aligned)).toBe(true);
    await experience.screenshot({
      path:"review/karina/" + test.info().project.name + "/experience-no-lines-" + width + ".png",
      animations:"disabled",
    });
  }
});

test("mobile disclosure, focus return and sticky shell", async ({ page }) => {
  await page.setViewportSize({width:390, height:844});
  await page.goto("/");
  const menu = page.locator("[aria-controls=nav-items]");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded","true");
  await page.screenshot({path:`review/karina/${test.info().project.name}/menu-390.png`});
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", {name:"Home"})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole("navigation").getByRole("link",{name:"Experience",exact:true}).click();
  await expect(page).toHaveURL(/#experience$/);
  await expect(page.locator("#experience")).toBeInViewport();
  await expect(menu).toHaveAttribute("aria-expanded","false");
  await page.setViewportSize({width:390, height:510});
  await page.mouse.wheel(0,200);
  await expect(page.locator("header")).toHaveAttribute("data-scrolled","true");
  await expect(page.getByRole("navigation")).toBeInViewport();
});

test("profile links, real portrait and withheld downloads", async ({page})=>{
  await page.goto("/");
  await expect(page.locator('a[download],a[href*="github.com"],a[href$=".pdf"]')).toHaveCount(0);
  await expect(page.getByRole("link",{name:"LinkedIn"})).toHaveAttribute("href","https://www.linkedin.com/in/karina-wahyu-sri-utami/");
  await expect(page.getByRole("link",{name:"Instagram"})).toHaveAttribute("href","https://www.instagram.com/karinavnl/");
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(2);
  for (const selector of ["#home section:first-of-type", "#contact"]) {
    await expect(page.locator(selector).first().locator('a[href^="mailto:"]')).toHaveAttribute("href","mailto:karinawys24@gmail.com");
  }
  const layers = await page.locator("figure").evaluate(el=>[...el.querySelectorAll("*")].map(node=>{
    const css=getComputedStyle(node);
    return css.backgroundImage+" "+css.maskImage;
  }).join(" "));
  for(const asset of ["glass-rear","glass-front","karina-mask","torso-mask","ribbon"]) expect(layers).toContain(asset);
});

test("axe checks desktop and expanded mobile menu", async ({ page }) => {
  await page.goto("/");
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:900});
    if (width === 390) await page.getByRole("button", {name:"Open menu"}).click();
    const { violations } = await new AxeBuilder({page}).analyze();
    expect(violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
  }
});
