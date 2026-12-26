import { test, expect } from "@playwright/test";

test("contact security policy and HTTP failure modes",async({request})=>{
  const json = {"Content-Type":"application/json"};
  for(const [status,headers,data] of [
    [400,json,"{"],
    [415,{"Content-Type":"text/plain"},"hello"],
    [413,json,"a".repeat(25000)],
    [403,{...json,Origin:"https://other.invalid"},"{}"],
    [403,{...json,"Sec-Fetch-Site":"same-site"},"{}"],
    [422,json,JSON.stringify({email:"invalid",message:"test"})],
  ] as const){
    const response=await request.post("/api/contact",{headers,data:Buffer.from(data)});
    expect(response.status()).toBe(status);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(Object.keys(await response.json())).toEqual(["error"]);
  }
  expect((await request.get("/api/contact")).status()).toBe(405);
});

test("all review pages have local navigation targets, metadata and readable galleries",async({page,request})=>{
  const links = new Set<string>();
  const titles = new Set<string>();
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",msg=>{if(msg.type()==="error" || /hydration/i.test(msg.text())) errors.push(msg.text())});
  const paths=["/","/projects","/projects/social-issue-case-mapping","/projects/operational-kudata-dashboard","/projects/waste-generation-distribution","/projects/indonesia-economic-dashboard","/projects/spatial-analysis","/projects/air-quality-forecasting","/projects/palm-oil-production-forecasting","/projects/mobile-phone-price-classification","/projects/wore","/projects/buyer"];
  for(const path of paths) {
    const response=await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    titles.add(await page.title());
    await expect(page.locator('link[rel="canonical"], meta[property="og:url"], meta[property="og:image"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content",/Karina Wahyu/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content",/.+/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("img:not([alt])")).toHaveCount(0);
    for(const href of await page.locator("a").evaluateAll(list=>list.map(el=>el.getAttribute("href")!))){
      const link=new URL(href,page.url());
      if (link.protocol === "mailto:") { expect(link.pathname).toBe("karinawys24@gmail.com"); continue; }
      if (link.origin !== new URL(page.url()).origin) {
        expect(link.protocol).toBe("https:");
        expect(["www.instagram.com","www.linkedin.com","scholar.its.ac.id","books.google.co.id"]).toContain(link.hostname);
        continue;
      }
      links.add(link.pathname+link.hash);
    }
    if(path.startsWith("/projects/") && await page.getByRole("button",{name:"Next"}).count()){
      await page.getByRole("button",{name:"Next"}).click();
      await page.locator("figure > button img").evaluate(async el=>(el as HTMLImageElement).decode());
    }
  }
  expect(titles.size).toBe(paths.length);
  for(const link of links) {
    const [url,hash] = link.split("#");
    const response=await request.get(url);
    expect(response.ok(),link).toBeTruthy();
    if(hash) expect(await response.text(),link).toContain('id="'+hash+'"');
  }
  expect(errors).toEqual([]);
  await page.goto("/projects/unpublished");
  await expect(page.getByRole("heading",{name:"Page not found"})).toBeVisible();
  await page.getByRole("link",{name:"Browse projects"}).click();
  await expect(page).toHaveURL("/projects");
});
