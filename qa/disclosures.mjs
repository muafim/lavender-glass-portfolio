import { chromium, firefox, webkit, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {local} from "./local.mjs";

const results = [];
await local(async base=>{
  for (const engine of [chromium,firefox,webkit]) {
    const browser = await engine.launch();
    try {
      const context = await browser.newContext({reducedMotion:"reduce"});
      const page = await context.newPage();
      await page.goto(base,{waitUntil:"networkidle"});
      await page.getByRole("button",{name:"View all skills"}).click();
      await expect(page.locator("#experience article")).toHaveCount(3);
      await page.getByRole("button",{name:"View All Experiences"}).click();
      await expect(page.locator("#experience article")).toHaveCount(9);
      for(const summary of await page.locator("details summary").all()) await summary.click();
      await expect(page.locator("#experience details[open]")).toHaveCount(9);
      await expect(page.locator("#organizations details[open]")).toHaveCount(5);
      const work = page.locator("#experience");
      for (const phrase of ["22+ container terminals","25+ user interviews","25 lecturers","6 periodic analytical reports within 3 months","458 survey responses","90+ records","K-Modes","30+ respondents"]) {
        await expect(work).toContainText(phrase);
      }
      await expect(page.locator("#publications")).toContainText("2025 conference · Published 2026 · Co-author");
      await expect(page.locator("#committees li:visible")).toHaveCount(14);
      await expect(page.locator("#tool-list li:visible")).toHaveCount(13);
      await page.evaluate(async ()=>{
        await document.fonts.ready;
        await Promise.all([...document.images].map(img=>{img.loading="eager";return img.decode()}));
      });
      for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
        await page.setViewportSize({width,height});
        const problems=await page.evaluate(()=>{
          const outside=[...document.querySelectorAll("details,summary,details li,details p,#skill-groups li,#tool-list li")].filter(el=>{
            const r=el.getBoundingClientRect();
            return r.width && (r.left < -1 || r.right > innerWidth+1 || el.scrollWidth>el.clientWidth+2);
          }).map(el=>el.textContent);
          if(document.documentElement.scrollWidth>innerWidth) outside.push("document");
          return outside;
        });
        assert.deepEqual(problems,[],engine.name()+" "+width+" "+problems.join(" "));
        const scan = [390,1440].includes(width) ? await new AxeBuilder({page}).analyze() : null;
        if (scan) assert.deepEqual(scan.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[]);
        results.push({browser:engine.name(),width,overflow:problems.length,axeViolations:scan?.violations.length??null});
      }
    } finally { await browser.close(); }
  }
});
await mkdir("review/karina",{recursive:true});
await writeFile("review/karina/disclosures.json",JSON.stringify(results,null,2)+"\n");
console.log(results.length+" expanded homepage checks passed.");
