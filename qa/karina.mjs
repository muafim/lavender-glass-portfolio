import {chromium, expect} from "@playwright/test";
import {local} from "./local.mjs";
import {mkdir,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";

const sizes = [[360,800],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]];
const measurements = [], images = new Set(), issues = [];
await local(async base => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({reducedMotion:"reduce"});
    page.on("pageerror", e=>issues.push(e.message));
    page.on("console", m=>{ if(m.type()==="error") issues.push(m.text()); });
    page.on("response", r=>{ if(r.status()>=400) issues.push(r.url()); });
    await page.goto(base+"/projects");
    const urls = await page.locator('main a[href^="/projects/"]').evaluateAll(links=>links.map(a=>a.pathname));
    assert.equal(new Set(urls).size,10);
    for (const path of urls) {
      await page.goto(base+path);
      await page.evaluate(()=>document.fonts.ready);
      await expect(page.locator("main h1")).toHaveCount(1);
      const next=page.getByRole("button",{name:"Next",exact:true});
      const img=page.locator("figure > button img");
      const total=await next.count()?Number((await page.locator("figcaption [role=status]").innerText()).split("/")[1]):1;
      for(const [width,height] of sizes) {
        await page.setViewportSize({width,height});
        for(let i=0;i<total;i++){
          if(total>1) await expect(page.locator("figcaption [role=status]")).toHaveText((i+1)+" / "+total);
          const item=await img.evaluate(async el=>{
            await el.decode();
            const bounds=el.getBoundingClientRect();
            return {src:el.getAttribute("src"),alt:el.alt,width:bounds.width};
          });
          assert.ok(item.alt && item.width>100 && item.width<=width && item.src.startsWith("/images/projects/"));
          images.add(item.src);
          const clipped = await page.evaluate(()=> {
            const problems=Array.from(document.querySelectorAll("main :is(h1,h2,h3,li,button,figcaption,dd,p,a)")).filter(el=>{
              const box=el.getBoundingClientRect();
              return box.width && (box.left< -1 || box.right>innerWidth+1 || el.scrollWidth>el.clientWidth+2);
            }).map(el=>el.textContent);
            if (document.documentElement.scrollWidth>innerWidth) problems.push("page overflow");
            return problems;
          });
          assert.deepEqual(clipped,[],path+" at "+width+" px, slide "+(i+1)+" "+clipped.join(" "));
          measurements.push({path,width,slide:i+1,file:item.src});
          if(total>1) await next.click();
        }
      }
    }
  } finally { await browser.close(); }
});
assert.equal(images.size,20);
assert.equal(measurements.length,120);
assert.deepEqual(issues,[]);
await mkdir("review/karina",{recursive:true});
await writeFile("review/karina/layouts.json",JSON.stringify({engine:"chromium",issues,measurements},null,2)+"\n");
console.log(measurements.length+" case study slide and viewport checks passed.");
