// Run with the same SITE_URL as the production build under test.
import {local} from "./local.mjs";
import {readFile, readdir, writeFile, mkdir} from "node:fs/promises";
import {join, extname} from "node:path";
import assert from "node:assert/strict";

const origin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : undefined;
const indexable = !!origin && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV==="production")
  && (process.env.PORTFOLIO_PREVIEW!=="1" || process.env.VERCEL_ENV==="production");
const pages = ["/","/projects", ...["social-issue-case-mapping","operational-kudata-dashboard","waste-generation-distribution","indonesia-economic-dashboard","spatial-analysis","air-quality-forecasting","palm-oil-production-forecasting","mobile-phone-price-classification","wore","buyer"].map(slug=>"/projects/"+slug)];
const samples = ["customer-churn-prediction","indonesian-sentiment-nlp","demand-forecasting-pipeline"];
const media = ["sample-4.webp","sample-5.webp","sample-6.webp","churn.svg","forecast.svg","sentiment.svg"];
const forbidden = ["nyambik132","Muhammad Firdaus",...samples,...media,"Firdaus","Mu'afi","Mu’afi","muafi","M8 29V12h10","sculpture.webp","sculpture-small.webp","Customer Churn Prediction","Indonesian Sentiment","Demand Forecasting Pipeline","Data Science Graduate","IndoBERT","SHAP to inspect","CONTACT_TO","CONTACT_FROM","RESEND_API_KEY","SUPABASE_SERVICE_ROLE_KEY","CMS_MIGRATION_EMAIL","sb_publishable_","portfolio_commit"];
const secrets = /(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:re_|sb_secret_|sk_live_|github_pat_|ghp_)[A-Za-z0-9_-]{22,}|\bAKIA[A-Z0-9]{16}\b)/;
const result = {scanned:0,clientFiles:0,http:{},secrets:0,previewMatches:0};
async function scan(path,publicOutput) {
  for(const file of await readdir(path,{recursive:true,withFileTypes:true})) {
    if(!file.isFile() || !/\.(?:js|mjs|ts|tsx|json|css|md|html|rsc|segment|txt|xml|svg|body|map|example)$/.test(extname(file.name))) continue;
    const text=await readFile(join(file.parentPath,file.name),"utf8");
    result.scanned++;
    if(secrets.test(text)) result.secrets++;
    if(!publicOutput) continue;
    result.clientFiles++;
    if(forbidden.some(marker=>text.includes(marker))) result.previewMatches++;
  }
}
for (const root of ["src","tests","unit","artwork","qa","cms-tests","scripts"]) await scan(root,false);
for (const file of await readdir(".next/server",{recursive:true,withFileTypes:true})) {
  if(!file.isFile() || !file.name.endsWith(".nft.json")) continue;
  const trace=JSON.parse(await readFile(join(file.parentPath,file.name),"utf8"));
  const privateFile=/(?:^|\/)(?:\.cms[^/]*|\.qa|review|karina-cms-design|\.env\.local)(?:\/|$)|\.(?:pdf|zip|sqlite(?:-wal|-shm)?)$/i;
  assert.ok(!trace.files.some(path=>privateFile.test(path.replaceAll("\\","/"))),"Local-only file in "+file.name);
}
for (const root of [".next/static","public"]) await scan(root,true);
for(const file of await readdir(".next/server/app",{recursive:true,withFileTypes:true})){
  if(!file.isFile() || !/\.(html|rsc|segment|body|meta)$/.test(file.name)) continue;
  const content=await readFile(join(file.parentPath,file.name),"utf8");
  result.scanned++; result.clientFiles++;
  if(secrets.test(content)) result.secrets++;
  if(forbidden.some(marker=>content.includes(marker))) result.previewMatches++;
}
for(const file of ["README.md","SUPABASE.md",".env.example","next.config.ts","package.json","package-lock.json","playwright.config.ts"]){
  if(secrets.test(await readFile(file,"utf8"))) result.secrets++;
  result.scanned++;
}
assert.equal(result.secrets,0,"Possible secret in scanned text. Review locally without dumping content.");
assert.equal(result.previewMatches,0,"A browser-consumable artifact contains preview markers.");
const projectImages = await readdir("public/images/projects");
assert.equal(projectImages.length,20);
assert.ok(!(await readdir("public",{recursive:true})).some(name=>/\.pdf$/i.test(name)));
await local(async base=>{
  const paths=[...pages,"/robots.txt","/sitemap.xml","/icon.svg","/images/karina-social.png",
    "/images/hero/karina-wahyu.png","/images/hero/karina-mask.svg",...projectImages.map(name=>"/images/projects/"+name)];
  const privatePaths=[...samples.map(s=>"/projects/"+s),...media.map(s=>"/images/preview/"+s),
    ...media.map(s=>"/images/"+(s.endsWith("svg")?"projects/":"home/")+s),"/.env.local","/artwork/preview/churn.svg",
    "/images/hero/sculpture.webp","/images/compact/sculpture.webp","/images/hero/sculpture-small.webp"];
  for(const path of [...paths,...privatePaths]){
    const response=await fetch(base+path);
    result.http[path]=response.status;
    assert.equal(response.status,privatePaths.includes(path)?404:200,path);
    if(!paths.includes(path)||/\.(webp|png)$/.test(path)) { await response.body?.cancel(); continue; }
    const payload=await response.text();
    assert.ok(!forbidden.some(marker=>payload.includes(marker)), "Unwanted marker in "+path);
    if (path==="/icon.svg") assert.ok(payload.includes("M6 10v20M17"));
    if(pages.includes(path)){
      const url = indexable ? new URL(path, origin).href : undefined;
      if(indexable){
        assert.equal(new URL(payload.match(/rel="canonical" href="([^"]+)"/)[1]).href,url,path);
        assert.equal(new URL(payload.match(/property="og:url" content="([^"]+)"/)[1]).href,url,path);
        const image = new URL(payload.match(/property="og:image" content="([^"]+)"/)[1]);
        assert.equal(image.origin,origin);
        assert.ok(paths.includes(image.pathname));
        assert.ok(payload.includes('name="twitter:image" content="'+image.href+'"'));
      } else {
        assert.doesNotMatch(payload, /rel="canonical"|property="og:(?:url|image)"/);
      }
      if (path==="/") {
        const links=Array.from(payload.matchAll(/href="mailto:([^"]+)"/g),match=>match[1]);
        assert.deepEqual(links,["karinawys24@gmail.com","karinawys24@gmail.com"]);
        assert.ok(payload.includes("Copy Draft"));
      }
      assert.equal(payload.includes('name="robots" content="noindex'),!indexable);
      assert.match(payload,/<title>[^<]*Karina Wahyu/);
      assert.doesNotMatch(payload.replace(/<script[\s\S]*?<\/script>/gi,"").replace(/<[^>]*>/g," "),/\bFM\b/);
      const schema = payload.match(/<script type="application\/ld\+json">(.+?)<\/script>/);
      assert.equal(Boolean(schema),indexable);
      if (schema) {
        const data = JSON.parse(schema[1]);
        assert.equal(data["@type"], path==="/"?"ProfilePage":path==="/projects"?"CollectionPage":"CreativeWork");
        assert.equal(data.url,url);
        assert.equal((data.mainEntity ?? data.author).name,"Karina Wahyu");
      }
      assert.ok(!response.headers.get("x-powered-by"));
      assert.equal(response.headers.get("x-content-type-options"),"nosniff");
      assert.ok(response.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
    }
    if(path==="/robots.txt") assert.ok(payload.includes(indexable?"Sitemap: "+origin+"/sitemap.xml":"Disallow: /"));
    if(path==="/sitemap.xml"){
      result.sitemap=Array.from(payload.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]);
      assert.deepEqual(result.sitemap,indexable?pages.map(path=>new URL(path,origin).href):[]);
    }
  }
});
await mkdir("review/karina",{recursive:true});
await writeFile("review/karina/release"+(indexable?"-https":"")+".json",JSON.stringify(result,null,2)+"\n");
console.log({origin, pages:pages.length, urls:Object.keys(result.http).length, scanned:result.scanned, sitemap:result.sitemap.length});
