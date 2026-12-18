import { local } from "./local.mjs";
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";

const measurements = [];
const source = await readFile("node_modules/next/dist/compiled/web-vitals/web-vitals.js","utf8");
await local(async base => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    for(const width of [390,1440]) {
      const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
      page.on("pageerror",error=>console.error(error.message));
      await page.addInitScript({content:`(()=>{
        const module = {exports:{}}, __dirname = "/";
        ${source};
        module.exports.onINP(value=>{window.inp=value.value},{reportAllChanges:true,durationThreshold:16});
        new PerformanceObserver(entries=>{
          for(const entry of entries.getEntries()) window.lcp = entry.element?.tagName+" "+(entry.url ? entry.url.split("/").at(-1) : "text");
        }).observe({type:"largest-contentful-paint",buffered:true});
      })()`});
      for (const route of ["/","/projects","/projects/air-quality-forecasting"]) {
        await page.goto(base+route,{waitUntil:"networkidle"});
        const button = name=>page.getByRole("button",{name,exact:true});
        if (route==="/") {
          await button("View all skills").click();
          await button("Show fewer skills").click();
          await page.locator("#experience summary").first().click();
        } else if(route==="/projects") {
          await button("Dashboards").click();
          await button("All").click();
          await page.getByRole("searchbox").pressSequentially("python",{delay:100});
        } else {
          await button("Enlarge project image").click();
          await page.keyboard.press("ArrowRight");
          await page.keyboard.press("Escape");
        }
        await page.waitForTimeout(700);
        const result=await page.evaluate(()=>({inp:window.inp??null,lcp:window.lcp,interactions:performance.interactionCount}));
        measurements.push({route,width,...result});
      }
      await page.close();
    }
  } finally { await browser.close(); }
});
console.table(measurements);
await writeFile("review/karina/interactions.json",JSON.stringify(measurements,null,2)+"\n");
