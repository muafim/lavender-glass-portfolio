import test from "node:test";
import assert from "node:assert/strict";
import { filterProjects } from "../src/lib/search";
import { profileSchema, visible, timelineEntry, collection, type ProjectCard } from "../src/content/schema";
import { contactSchema, draftSchema, messageText } from "../src/lib/contact";
import { limiter, mailConfig, handleContact } from "../src/lib/mail";
import { allowIndexing, siteOrigin } from "../src/lib/site";
import { about, experiences } from "../src/content/home";
import { profile as contentProfile } from "../src/content/profile";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const profile = {name:"Test",status:"preview",role:"Example",bio:"Example",cv:"/documents/cv.pdf",
  github:"https://github.com/example",linkedin:"https://www.linkedin.com/in/example",email:"test@example.invalid"};
const config = {provider:"resend" as const,key:"offline-test-only",from:"from@example.invalid",to:"to@example.invalid"};
const payload = {name:"Test",email:"test@example.invalid",subject:"Test",message:"Local test"};
function request(data:unknown, headers:Record<string,string>={}) {
  return new Request("http://localhost/api/contact",{method:"POST",body:JSON.stringify(data),
    headers:{"content-type":"application/json",...headers}});
}

test("only a configured public HTTPS origin can identify an indexable site",()=>{
  assert.equal(siteOrigin(""),undefined);
  for (const bad of ["http://portfolio.invalid","https://user@portfolio.invalid","https://portfolio.invalid/path",
    "https://portfolio.invalid?q=1","https://portfolio.invalid#x","https://127.0.0.1","https://localhost"]) {
    assert.throws(()=>siteOrigin(bad), /SITE_URL/);
  }
  const origin = siteOrigin("https://portfolio.invalid/");
  assert.equal(origin?.origin,"https://portfolio.invalid");
  assert.equal(allowIndexing(origin,false,"production"),true);
  assert.equal(allowIndexing(undefined,false,"production"),false);
  assert.equal(allowIndexing(origin,true),false);
  assert.equal(allowIndexing(origin,false,"preview"),false);
});
test("recipient alone keeps delivery disabled",async()=>{
  const config = mailConfig({CONTACT_TO:"karinawys24@gmail.com"});
  assert.equal(config,undefined);
  let attempted = false;
  const response = await handleContact(request(payload),config,async()=>{attempted=true;throw Error();});
  assert.equal(response.status,503);
  assert.equal(attempted,false);
});
test("publication rules exclude drafts and default to public records",()=>{
  assert.equal(visible("preview",false),false);
  assert.equal(visible("preview",true),true);
  assert.equal(visible("draft",true),false);
  assert.equal(visible("published",false),true);
});
test("profile only accepts local PDFs and appropriate HTTPS links",()=>{
  assert.equal(profileSchema.safeParse(profile).success,true);
  for (const wrong of [{cv:"../cv.pdf"},{github:"https://github.com/"},{linkedin:"https://example.org/in/a"},{email:"wrong"}]) {
    assert.equal(profileSchema.safeParse({...profile,...wrong}).success,false);
  }
});
test("timeline rejects impossible date ranges",()=>{
  const entry = {status:"published",title:"Test",detail:"Example",start:"2025-01-01"};
  assert.equal(timelineEntry.safeParse(entry).success,true);
  assert.equal(timelineEntry.safeParse({...entry,end:"2024-01-01"}).success,false);
});
test("CV experience content includes all nine roles in reverse chronological order",()=>{
  assert.equal(experiences.length,9);
  assert.deepEqual(experiences.map(item=>[item.organization,item.title,item.period]),[
    ["PT Bumi Menara Internusa","HR Data Analyst Intern at Payroll & Management System","Sep 2026 – Present"],
    ["PT ITS Tekno Sains × Kementerian Komunikasi dan Digital","Research Assistant (Analyst)","Sep 2026 – Nov 2026"],
    ["Gapaian","AI Product Manager Intern","May 2026 – Oct 2026"],
    ["PT Pelindo Terminal Petikemas (SPTP)","Marketing Data Analyst Intern at Commercial & Customer Relations Department","Jul 2026 – Sep 2026"],
    ["Eduprima Education Group","Private Tutor Freelance","Apr 2026 – Jun 2026"],
    ["Pusat Studi Potensi Daerah dan Pemberdayaan Masyarakat (PDPM) ITS","Project Assistant Intern (Data & Monitoring)","Aug 2025 – Dec 2025"],
    ["Pusat Studi Potensi Daerah dan Pemberdayaan Masyarakat (PDPM) ITS","Data Entry & Validator","Aug 2025 – Oct 2025"],
    ["DP3APPKB Pemerintah Kota Surabaya","Data Scientist Intern at Information Technology Team","Jan 2025 – Feb 2025"],
    ["CESSDA","E-Numerator Freelance","Dec 2023 – Jan 2024"],
  ]);
  assert.deepEqual(experiences.map(item=>item.location),[
    "Surabaya, Indonesia","Remote","Remote","Surabaya, Indonesia","Surabaya, Indonesia",
    "Surabaya, Indonesia","Surabaya, Indonesia","Surabaya, Indonesia","Surabaya, Indonesia",
  ]);
  assert.equal(experiences[1].project,"Community Satisfaction Index (CSI), Service Quality Perception Index (SQPI), & Anti-Corruption Perception Index (ACPI)");
  assert.equal(experiences[4].project,"Statistics for Business & Management");
  assert.equal(experiences[5].project,"Gerakan 1000 Digital Marketing UMi/UMKM");
  assert.equal(experiences[6].project,"Annual Non-Tobacco Income of Contracted Tobacco Farmers in Indonesia (Sadhana)");
  assert.ok(experiences.every(item=>item.responsibilities && item.responsibilities.length>0));
  assert.match(about.introduction,/Statistics graduate from Institut Teknologi Sepuluh Nopember/);
  assert.match(about.interests,/logistics, food manufacturing, government, consulting and social research/);
  assert.equal(contentProfile.role,"Data Analyst & Reporting");
});
test("experience marks use local published assets or an explicit licensed-logo fallback",()=>{
  const localSources = experiences.flatMap(item=>item.companyMarks ?? []).filter(mark=>mark.kind==="image");
  assert.equal(localSources.length,9);
  for(const mark of localSources) {
    if(mark.kind!=="image") continue;
    assert.ok(existsSync(resolve(process.cwd(),"public",mark.src.slice(1))),`Missing local logo ${mark.src}`);
  }
  const fallbacks=experiences.flatMap(item=>item.companyMarks ?? []).filter(mark=>mark.kind==="initials");
  assert.deepEqual(fallbacks.map(mark=>mark.kind==="initials"?mark.value:""),["C"]);
  assert.ok(localSources.some(mark=>mark.kind==="image"&&mark.src==="/images/companies/its-tekno-sains.webp"));
  assert.equal(localSources.filter(mark=>mark.kind==="image"&&mark.src==="/images/companies/pdpm-its.webp").length,2);
});
test("projects require distinct slugs and safe asset paths",()=>{
  const item={sourcePage:13,name:"Test",slug:"sample",status:"preview",category:"Data",stack:["SQL"],summary:"Test",featured:true,
    gallery:[{src:"/images/test.webp",alt:"Example"}],overview:"Overview",problem:"Question",objectives:"Goal",
    methodology:"Method",implementation:"Steps",results:"Evaluation",limitations:"Limit",lessons:"Lessons"};
  assert.ok(collection.safeParse([item]).success);
  assert.ok(!collection.safeParse([item,item]).success);
  assert.ok(!collection.safeParse([{...item,gallery:[{src:"../bad.jpg",alt:"Wrong"}]}]).success);
});
test("multi-term search matches stack, title and category together",()=>{
  const card:ProjectCard={slug:"abc",status:"preview",name:"Text models",category:"Language",stack:["Python"],summary:"Sentiment",cover:{src:"/images/x.png",alt:"Preview"}};
  assert.equal(filterProjects([card],"  LANGUAGE   python text ","Language").length,1);
  assert.equal(filterProjects([card],"python","Data").length,0);
});
test("draft validation differs from mail, rejects whitespace, long inputs and extra fields",()=>{
  const draft = {...payload,name:"",email:""};
  assert.ok(draftSchema.safeParse(draft).success);
  assert.ok(!contactSchema.safeParse(draft).success);
  for(const fields of [{message:" "},{message:"x".repeat(4001)},{subject:"a\nb"},{website:"spam"},{to:"test@example.invalid"}]) {
    assert.ok(!contactSchema.safeParse({...payload,...fields}).success);
  }
  assert.equal(messageText(draft),"Test\n\nLocal test");
});
test("incomplete delivery configuration fails closed",async()=>{
  assert.equal(mailConfig({}),undefined);
  assert.equal(mailConfig({CONTACT_PROVIDER:"resend",RESEND_API_KEY:"invalid",CONTACT_FROM:config.from,CONTACT_TO:config.to}),undefined);
  const res=await handleContact(request(payload),undefined,()=>{throw Error("Unexpected request");});
  assert.equal(res.status,503);
});
test("reject cross-site, incorrect media, large body and spam",async()=>{
  assert.equal((await handleContact(request(payload,{origin:"https://untrusted.invalid"}),undefined)).status,403);
  assert.equal((await handleContact(request(payload,{"sec-fetch-site":"cross-site"}),undefined)).status,403);
  assert.equal((await handleContact(request(payload,{"content-type":"text/plain"}),undefined)).status,415);
  assert.equal((await handleContact(request({...payload,message:"x".repeat(26000)}),undefined)).status,413);
  assert.equal((await handleContact(request({...payload,website:"spam"}),undefined)).status,422);
});
test("rate limiter resets after expiry and keeps independent buckets",()=>{
  const allow = limiter(2,1000);
  assert.ok(allow("a",0));assert.ok(allow("a",99));assert.ok(!allow("a",999));
  assert.ok(allow("b",999));assert.ok(allow("a",1000));
});
test("isolated transport contract requires receipt and preserves the destination",async()=>{
  // Inject a local transport. No provider or email account is accessed.
  let captured;
  const keys: string[] = [];
  const denied = await handleContact(request(payload),config,async(_,opts)=>{
    captured=JSON.parse(String(opts?.body));
    keys.push(new Headers(opts?.headers).get("Idempotency-Key")!);
    return Response.json({error:"denied"},{status:403});
  });
  assert.deepEqual(captured,{from:config.from,to:[config.to],reply_to:payload.email,subject:"Portfolio · Test",text:messageText(payload)});
  assert.equal(denied.status,502);
  const invalid=await handleContact(request(payload),config,async(_,opts)=>{
    keys.push(new Headers(opts?.headers).get("Idempotency-Key")!);
    return Response.json({id:" "});
  });
  assert.match(keys[0],/^portfolio\/[a-f0-9]{64}$/);
  assert.equal(keys[0],keys[1]);
  assert.equal(invalid.status,502);
  const failed=await handleContact(request(payload),config,async()=>{throw Error("failure");});
  assert.equal(failed.status,502);
  assert.ok(!(await failed.text()).includes(config.key));
  for (let i=0; i<2; i++) await handleContact(request(payload), config, async()=>Response.json({}));
  const limited = await handleContact(request(payload),config,async()=>Response.json({id:"unexpected"}));
  assert.equal(limited.status,429);
  assert.equal(limited.headers.get("Retry-After"),"60");
});
