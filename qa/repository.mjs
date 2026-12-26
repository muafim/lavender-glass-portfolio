// By default check exactly what is staged. --worktree also covers new files before staging.
import {execFileSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";
import {posix as path} from "node:path";
import assert from "node:assert/strict";

function git(...args) {
  return execFileSync("git",args,{maxBuffer:16*1024*1024});
}
const working = process.argv.includes("--worktree");
const files = git("ls-files","-z",...(working ? ["--cached","--others","--exclude-standard"] : []))
  .toString().split("\0").filter(file => file && (!working || existsSync(file)));
const read = file => working ? readFileSync(file) : git("show",":"+file);
const names = new Set(files);
assert.equal(names.size,new Set(files.map(f=>f.toLowerCase())).size,"Case collision");
const blocked = /(^|\/)(?:\.env[^/]*|\.next|\.vercel|\.qa|node_modules|test-results|playwright-report|review|screenshots|design[- ]reference|\.npmrc|artwork\/(?:phase07|preview))(\/|$)|\.(?:pdf|zip|7z|img|log|har|key|pem|p12|pfx|dump|sqlite(-wal|-shm)?)$/i;
const secret = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:re_|sb_secret_|sk_live_|github_pat_|ghp_|gho_|AKIA)[A-Za-z0-9_-]{16,}|^ *(?:RESEND_API_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_DB_PASSWORD|[A-Z_]+_TOKEN)=\S+/m;
const assets = new Set();
const sqlReview = /^supabase\/review\/(?:README\.md|(?:staging-initial-import-only|staging-normal-writer|restore-staging-writer-before-import|restore-import-after-normal|declined-scope-cms-revision-writes)\.sql|01-initial\.diff|02-normal\.diff|normal-targeted\.diff)$/;
let total = 0, imports = 0;
for (const file of files) {
  assert.ok(file===".env.example" || sqlReview.test(file) || (!blocked.test(file) && !/^(?:\.cms[^/]*|karina-cms-design)\//.test(file)),"Unexpected file in Git index: "+file);
  const data = read(file);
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
for(const file of ["package.json","package-lock.json",".env.example","next.config.ts","tsconfig.json"]) assert.ok(names.has(file),file);
assert.ok(names.has("public/icon.svg") || names.has("src/app/icon.svg"),"Missing favicon");
const manifest=JSON.parse(read("package.json"));
const lock=JSON.parse(read("package-lock.json"));
for(const key of ["name","version","engines","dependencies","devDependencies"]) assert.deepEqual(manifest[key],lock.packages[""][key]);
for(const dependency of ["@next/swc-linux-x64-gnu","@img/sharp-linux-x64","@img/sharp-libvips-linux-x64"]) assert.ok(lock.packages["node_modules/"+dependency]);
console.log({files:files.length,bytes:total,imports,assets:assets.size,publicFiles:files.filter(f=>f.startsWith("public/")).length});
