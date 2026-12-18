// Inspect the Git index, including case-sensitive paths, before the initial commit.
import {execFileSync} from "node:child_process";
import {posix as path} from "node:path";
import assert from "node:assert/strict";

function git(...args) {
  return execFileSync("git",args,{maxBuffer:16*1024*1024});
}
const files = git("ls-files","-z").toString().split("\0").filter(Boolean);
const names = new Set(files);
assert.equal(names.size,new Set(files.map(f=>f.toLowerCase())).size,"Case collision");
const blocked = /(^|\/)(?:\.env[^/]*|\.next|\.vercel|\.qa|node_modules|test-results|playwright-report|review|screenshots|design[- ]reference|\.npmrc|artwork\/(?:phase07|preview))(\/|$)|\.(?:pdf|zip|7z|img|log|har|key|pem|p12|pfx)$/i;
const secret = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:re_|sk_live_|github_pat_|ghp_|gho_|AKIA)[A-Za-z0-9_-]{16,}|^ *(?:RESEND_API_KEY|[A-Z_]+_TOKEN)=\S+/m;
const assets = new Set();
let total = 0, imports = 0;
for (const file of files) {
  assert.ok(file===".env.example" || !blocked.test(file),"Unexpected file in Git index: "+file);
  const data = git("show",":"+file);
  total += data.length;
  assert.ok(data.length < 5*1024*1024,"Review oversized file: "+file);
  if (/\.(?:png|webp|jpg|woff2)$/i.test(file)) continue;
  const content=data.toString();
  assert.ok(!secret.test(content),"Review possible secret in "+file);
  if (!file.startsWith("src/")) continue;
  for(const [,spec] of content.matchAll(/(?:from\s+|import\s+)["']((?:@\/|\.\.?\/)[^"']+)["']/g)) {
    const base = spec.startsWith("@/") ? "src/"+spec.slice(2) : path.join(path.dirname(file),spec);
    assert.ok(["",".ts",".tsx","/index.ts","/index.tsx"].some(s=>names.has(base+s)),file+" → "+spec);
    imports++;
  }
  for(const [asset] of content.matchAll(/\/(?:images|logos)\/[\w/-]+\.(?:png|svg|webp|jpg)/g)) assets.add(asset);
  if(file==="src/content/projects.ts"){
    for(const [,name] of content.matchAll(/visual\("([\w-]+)"/g)) assets.add("/images/projects/"+name+".webp");
  }
  if(file==="src/content/home.ts"){
    const tools = content.split("export const tools =")[1].split("export const skills")[0];
    for(const [,icon] of tools.matchAll(/\["[^"]+","([\w-]+)"\]/g)) assets.add("/logos/"+icon+(icon==="arcgis"?".webp":".svg"));
  }
}
for(const asset of assets) assert.ok(names.has("public"+asset),"Missing or mis-cased asset "+asset);
for(const file of ["package.json","package-lock.json","src/app/icon.svg",".env.example","next.config.ts","tsconfig.json"]) assert.ok(names.has(file),file);
const manifest=JSON.parse(git("show",":package.json"));
const lock=JSON.parse(git("show",":package-lock.json"));
for(const key of ["name","version","engines","dependencies","devDependencies"]) assert.deepEqual(manifest[key],lock.packages[""][key]);
for(const dependency of ["@next/swc-linux-x64-gnu","@img/sharp-linux-x64","@img/sharp-libvips-linux-x64"]) assert.ok(lock.packages["node_modules/"+dependency]);
console.log({files:files.length,bytes:total,imports,assets:assets.size,publicFiles:files.filter(f=>f.startsWith("public/")).length});
