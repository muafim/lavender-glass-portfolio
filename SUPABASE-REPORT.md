# Phase 2 · Original local verification report

This records the original integration run. [Two-administrator provisioning and current configuration](SUPABASE.md#provision-the-two-administrators) supersede the earlier single-admin setup.

**Decision.** The implementation is ready for an authorized staging rehearsal. Hosted Supabase and Vercel are **Not Yet Verified**. No remote schema changes, account creation, hosted imports, emails, commits, pushes or deployments were performed. Local SQLite data and credentials were kept in place.

[Setup, PowerShell commands, administrator provisioning, import and rollback](SUPABASE.md) · [Environment template](.env.example) · [Vercel settings](DEPLOYMENT.md)

## Data inventory and migration

The active SQLite snapshot was the source, including its published studio portrait. The working database contained **91 published records**, zero pending drafts and zero archives. Draft and archive behavior was tested on independent fixture records. Counts here are logical editor records, before normalization.

| Module | Records | Module | Records |
| --- | ---: | --- | ---: |
| Profile and hero | 1 | About | 1 |
| Expertise | 4 | Skills and tools | 36 |
| Projects | 10 | Work experience | 9 |
| Education | 1 | Organizations | 4 |
| Committees | 14 | Certifications | 7 |
| Publications | 2 | Contact and social | 1 |
| Website and SEO | 1 | **Total** | **91** |

The migration inventory contains **44 files** across 2 portraits, 21 marks, 20 project visuals and 1 website graphic. There are no PDF uploads. Source formats were 26 WebP, 2 PNG and 16 bundled SVG. The trusted SVG marks were converted to PNG for Storage. The prepared files total 2,573,975 bytes. The largest is 248,076 bytes. No missing files or broken media references were reported. The PostgreSQL rehearsal matched the ordered published content of all 13 modules, including employer and partner logo alt text. CV page references were checked separately in the editor data. Each migration preflight creates a protected local backup and inventory. Keep backups out of source control and deployments.

The local rehearsal read a consistent copy, verified relationships and file types, transferred 44 objects to an in-memory Storage fixture, checked their digests and imported 91 records into a disposable PostgreSQL cluster. Identical replay uploaded zero files and made no new revision. A changed target blocked import. The test server was stopped. This was **not a hosted migration**.

## Results

| Validation | Status | Evidence and scope |
| --- | --- | --- |
| Clean install | Passed | `npm ci --prefer-offline --no-audit --no-fund` installed 397 packages. npm reported deprecation and optional cleanup warnings on Windows. |
| Lint and type checks | Passed | `npm run lint`, `npm run typecheck` |
| Unit tests | Passed | 25 tests, zero failures. Includes configuration, client keys, callback hosts, cookie flags, content, media and public draft filtering. |
| Migration dry run | Passed | `npm run cms:migrate -- --dry-run` completed with 91 records, 44 assets and zero inventory problems. No network calls. |
| Database, roles and Storage policies | Passed | PostgreSQL 18.6, both migrations, 20 RLS tables and five private buckets. Anonymous and ordinary users denied writes, admin state, drafts and unauthorized uploads. Tested archive, stale revisions, rollback on a broken reference, membership revocation, protected deletion and hidden contact. |
| Local Supabase client integration | Passed | Official clients against a loopback API test double and real database. Verified import, replay, create, edit, publish, archive, upload, usage and delete. Auth responses, the HTTP adapter and file bytes are fixtures. |
| Supabase-mode browser check | Passed | Chromium ran the optimized Next server with local fixtures. Verified non-admin rejection, login, session persistence and refresh, sign-out, invalid link, PKCE exchange and password-update request. Checked origin rejection, private preview, synchronization, logo and image decoding, 12 canonicals, robots, sitemap and the ten case studies. Viewports 1440, 768 and 390 px. |
| SQLite editor regression | Passed | `npm run test:cms` passed 6 of 6 in Chromium with an isolated store. Covers recovery, all editor modules, account revocation, publishing, media, project aliases, layouts, dialogs and keyboard interactions. |
| Public regression | Passed | `npm test` passed 123 of 123 on the offline production build in Chromium, Firefox and WebKit, including six widths, accessible navigation, logos, all project routes, gallery, contact draft, 404 and unavailable local editor endpoints. |
| Production builds | Passed | `npm run build` succeeded in both offline source and Supabase modes. An initial dynamic project detail failure was fixed by removing static parameter generation. The final Supabase route table shows request-time project rendering. |
| Release checks | Passed | `node qa/release.mjs` checked 58 URLs and 191 files on the offline build. Zero secret-pattern or preview-marker matches. Private CMS stores were absent from file traces. `node qa/repository.mjs --worktree` checked the lockfile, relative imports, asset case and file exclusions. |
| Hosted Supabase | Not Yet Verified | No authorized target, real publishable key or provisioned administrator. Docker and a full local Supabase stack were unavailable. Confirm managed grants, real Auth policies, refresh rotation, recovery delivery, storage object bytes and the Data API on staging. |
| Vercel, physical devices and live email | Not Yet Verified | No deployment. Browser widths were emulated. No live authentication or contact email was sent. |

The browser and text scans cover the tested paths and known markers. They cannot establish the security of an unconfigured hosted project. The public and SQLite browser suites ran before the final Supabase-only logo-label adjustment. The Supabase browser rehearsal, builds, lint, type checks, unit tests and release checks ran again after that adjustment. The existing visual design and artwork were retained. No pixel-perfect equivalence claim is made for hosted images.

## Reproduce the isolated integration check

Install Node 22.18+ in the 22.x line, the locked packages, Playwright Chromium, local PostgreSQL tools (`initdb`, `pg_ctl`) and an existing populated local SQLite instance. If PostgreSQL tools are outside PATH, set `PG_BIN` to their installation directory. Use a disposable PowerShell session without hosted credentials. Stop other Next processes for this project before building. These loopback build values do not contact Supabase.

```powershell
Set-Location -LiteralPath 'D:\porto\glass portfolio'
$env:CONTENT_BACKEND = 'supabase'
$env:SITE_URL = 'https://portfolio.invalid'
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54971'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_' + [guid]::NewGuid().ToString('N')
$env:CONTACT_PROVIDER = ''
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
npm run test:postgres -- --browser
```

The test harness binds to loopback on a random PostgreSQL port, a random test API port and port 3461 for Next. It generates a test-only account and key at runtime. `npm run test:postgres` runs the database and SDK portion without the browser. `npm run cms:types` regenerates the typed read and RPC contract from a fresh local migration catalog. See [README](README.md) for the separate offline public and SQLite suites. Restart with real settings and rebuild after testing.

## Phase 2 file inventory

The workspace already contained uncommitted CMS changes. This inventory covers the integration work and does not reclassify all earlier changes as Phase 2.

| Area | Paths |
| --- | --- |
| Server adapter and data model | `src/cms/backend.ts`, `client.ts`, `supabase.ts`, `database.types.ts`, `export.ts`, `repository.ts`, `model.ts`, `validation.ts`, `site.ts` |
| Auth | `src/cms/ssr.ts`, `remote-auth.ts`, `session.ts`, `src/proxy.ts`, `src/app/auth/callback/route.ts` |
| Database | Added `supabase/migrations/20261223000100_live_repository.sql` after the existing `20261222000100_portfolio.sql` |
| Admin HTTP and UI | `src/app/api/admin/[operation]/route.ts`, `src/app/api/media/[id]/route.ts`, `src/app/admin/[[...path]]/{page,error}.tsx`, `src/app/admin/site/[[...path]]/page.tsx`, `src/components/admin/{Access,Editor,Lists,Media,Workspace,shared}.tsx` |
| Site and metadata | `src/app/page.tsx`, `src/app/projects/{layout.tsx,(archive)/page.tsx,[slug]/page.tsx}`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/seo.tsx`, `src/components/PortraitStage.tsx` |
| Import and validation | `scripts/{cms,migrate,migration,pg-fixture,test-api,test-postgres,test-remote}.ts`, `unit/supabase.test.ts`, `playwright.cms.ts`, `qa/{release,repository}.mjs` |
| Configuration and instructions | `package.json`, `package-lock.json`, `next.config.ts`, `.env.example`, `.gitignore`, `.vercelignore`, `README.md`, `CMS.md`, `DEPLOYMENT.md`, `SUPABASE.md`, `SUPABASE-REPORT.md` |
