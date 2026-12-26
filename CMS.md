# Karina Wahyu portfolio CMS

For hosted editing, follow [Supabase, Vercel and rollback](SUPABASE.md). This document describes local SQLite use and the original CMS design review. The adapters keep separate accounts, sessions and data. Editing one does not synchronize the other.

## Local startup

Use Node 22.18.x or a later 22.x release and npm. Run these commands in a private PowerShell terminal from the local checkout.

```powershell
Set-Location -LiteralPath 'D:\porto\glass portfolio'
npm ci
npm run cms:setup
npm run dev -- --hostname 127.0.0.1
```

1. Only Muhammad Firdaus Mu'afi (`nyambik132@gmail.com`) and Karina Wahyu Sri Utami (`karinawys24@gmail.com`) have local account slots. Use `npm run cms:setup -- karinawys24@gmail.com` or `npm run cms:setup -- nyambik132@gmail.com` in a trusted private terminal. Each command generates a unique password only for an unconfigured account. Save the result in that person's password manager. The upgrade preserves the existing login and invalidates legacy single-user sessions.
2. Open [Sign In](http://127.0.0.1:3000/admin/login) and [the public homepage](http://127.0.0.1:3000/). Use the same host throughout. On later starts only the dev command is needed. Keep the server on loopback. Avoid tunnels, shared terminals and LAN exposure.
3. If locked out, enter the login email on Forgot Password, run `npm run cms:recovery -- your-email` with the matching administrator address in a second local terminal, then enter the one-use code in Reset Password. It expires 15 minutes after the request. Reset revokes only that person's sessions. No recovery email is sent.
4. On a fresh machine copy the supplied file privately to `karina-cms-design/WhatsApp Image 2026-12-22 at 10.39.20 AM.webp` before first startup or seeding. The initial seed imports the original bytes. Without the file, the login falls back to the approved portrait and the studio option is omitted. The dedicated mask is tied to this original. A normal later upload is a custom portrait.
5. `npm run cms:seed` initializes content without generating credentials. It leaves an existing store alone. `npm run cms:export` creates a private content snapshot. Neither requires Supabase credentials.

## Architecture and content inventory

The original Next.js App Router site had typed source files, local fonts and artwork, a searchable archive, ten case studies, a contact endpoint, a draft fallback, and public browser and unit tests. Additional copy lived directly in the hero, timeline, archive, metadata and footer. It had no editable data store, administrator account or publication workflow.

[The seed adapter](src/cms/seed.ts) combines the original `src/content` data with the existing section text. [The site projection](src/cms/site.ts) supplies published or authenticated draft views to the same components. The source files remain the production baseline. Existing CV-based work history was reused. Professional facts, documents and photos from historical example designs were excluded.

The inventory is **91 content records** plus **44 media references** with the supplied studio portrait. [Field definitions](src/cms/model.ts) drive the forms and [server validation](src/cms/validation.ts). Records have stable IDs, timestamps, positions, typed status, working and published content, and references to media. Unknown facts stay blank.

| Editor | Seed | Fields and public use |
| --- | ---: | --- |
| Profile & Hero | 1 | Full and display names, role, greeting, tagline, description, badge, image, alt, focal point, crop, two calls to action. Also feeds navigation and structured identity. |
| About | 1 | Section label, heading, biography, highlight links, action, personal details and optional public CV. |
| Expertise | 4 | Title, description, glass motif, accent and position. |
| Skills & Tools | 36 | 13 tools with local marks, 14 technical skills, 9 interpersonal skills, featured priority and order. |
| Projects | 10 | Slug, title, category, featured status, period, role, summary, technologies, eight case-study sections, links, SEO and gallery. Original source-page references are retained. |
| Work Experience | 9 | Employer and partner marks, role, team, dates, ongoing status, type, location, project or subject, responsibilities, achievements and technologies. Each role stays separate. |
| Education | 1 | Institution, logo, degree, major, dates, GPA and scale, honors, coursework, thesis, URL and description. |
| Organizations | 4 | Organization, logo, position, dates, description, responsibilities and achievements. |
| Committees & Events | 14 | Event name, role, organization, date and description. |
| Certifications | 7 | Name, issuer, dates, credential ID, link, description and optional public attachment. |
| Publications | 2 | Title, authors, credit, type, year or publication chronology, venue, DOI, ISBN, URL, cover and abstract. |
| Contact | 1 | Heading, copy, email, LinkedIn, Instagram, GitHub, custom links and visibility. All public social links use these values. |
| SEO & Settings | 1 | Site name, logo, icon, footer, copyright, title, description, canonical origin, sharing image and copy, indexing, archive text, skills introduction and workflow. |

Public interface labels, decorative glass artwork, masks and breakpoints remain design-system code. The email field is read-only. Both mailto links use `karinawys24@gmail.com`. Server delivery stays off unless a provider and that exact destination are configured. The copy-draft fallback is available without delivery credentials.

## Editorial workflow

- Search across sections or use the current list filters. **Draft · live version** means visitors still see the last publication. Dashboard counts of drafts and live versions can overlap.
- **Save as Draft** persists a working version. **Preview Website** opens saved drafts in a protected viewport. Unsaved changes remain in the editor. **Save & Publish** updates the local public site after validation. Refresh an already open tab to see the result.
- **Display order** selects a one-based position. Featured skills sort first within their group. Archive removes an entry from public view while keeping it editable. Delete removes both versions after confirmation. Duplicate creates a new draft from the saved entry.
- The first gallery slide is the cover. Use the arrows to reorder slides. Alt text and captions travel with each slide. Changing a published slug prompts for confirmation and keeps old addresses as HTTP 308 redirects. Missing and archived case studies return 404. Published changes invalidate the root layout, including archive, study and metadata consumers.
- **Projects → Gallery & Links** accepts four optional URLs for a GitHub repository, project document, presentation or PPT, and live demo. Use absolute HTTP or HTTPS addresses without embedded credentials. GitHub links must point to a path on github.com. Use public sharing links, since each published URL opens in a new tab. Clear any field and publish to remove its button.
- SQLite snapshots and Supabase `projects.fields` store `github`, `documentUrl`, `presentationUrl` and `demo` separately for drafts and publications. Existing entries default missing fields to blank on read. No SQL migration or reseeding is required.
- **Profile & Hero → Use studio portrait** selects the original supplied WebP. The traced mask and existing glass layers preserve the facial features and frame. Adjust alt text, focal point and zoom, save a draft and review all three viewport sizes before confirming publication. The review screenshots used an isolated database. The default website portrait remains unchanged. Supply transparent cutouts for other custom portraits.
- The media library supports search, category and format filters, list and grid layouts, usage details, uploads, editing, replacement and removal. Selecting a slide copies the library alt and caption. Replacement creates a separate file and updates affected working copies. Republish those entries to change the live versions. Bundled originals and referenced files cannot be deleted from the library.
- Internal navigation warns about unsaved edits. Browser exits use the native warning. Correct invalid fields and save again. Retry a transient failure with the retained input. A stale revision requires copying the pending edit aside, reloading the latest version and reapplying it. There is no automatic merge or historical version browser.
- Account Settings can change the local display name after a password check. Login emails and hosted names are read-only. Local audit records identify the authenticated account by its fixed address. The public profile remains independent.

## Storage, authentication and privacy

The local adapter uses Node's built-in SQLite in `.cms/portfolio.sqlite`. `CMS_INSTANCE` optionally selects a separate directory with an alphanumeric suffix. The store contains a validated versioned JSON snapshot, binary files, two administrator slots, private content audit records, session digests and attempt records. Transactions update content and media together. Revisions prevent stale overwrites. The synchronous adapter reads the whole snapshot and is intended for local use with private persistent local storage.

Development auth requires local development mode and is disabled on Vercel. The server verifies loopback hosts, sessions, expected request origin and a custom mutation header. Passwords use salted scrypt. A random token is carried by an HttpOnly, SameSite Strict cookie and stored only as a digest. Sessions expire after one hour or 24 hours with Remember Me. Rate limiting applies to local login and recovery attempts. Logout and account-wide revocation invalidate sessions on the server. Local HTTP is limited to this loopback configuration.

New media requires an authorized session until it is used by published content. A small derivative of the studio image is deliberately available on the local login screen. Approved files under `public/` are always public. JPEG, PNG, WebP and PDF uploads are limited to 10 MiB. Sharp decodes and normalizes images to WebP. PDF checks cover structure, page count and common active content. PDFs are served as attachments. These checks do not provide full malware scanning. Only use trusted documents and review redactions before publishing.

Stop the server before backing up the whole SQLite directory. Protect that copy as sensitive data. It includes account and session state, so revoke sessions after a restore. Portable content exports omit account data. Database folders, exports, design references and screenshots are ignored in Git. Never copy private files into the public directory.

## Implemented screens and visual review

The design source was the local Stitch ZIP in `karina-cms-design/`, including both CMS Markdown guides and 35 HTML and screenshot pairs. Referenced component paths were checked against the archive. The dashboard was built as reusable React views, with the approved Plus Jakarta Sans and JetBrains Mono fonts, a 264 px desktop sidebar, translucent topbar, breadcrumb, search, pale ambient lighting and crisp form surfaces. The sample controls and counts in the older portfolio references were excluded.

| Stitch frames | Working implementation | Review evidence in `review/cms/` |
| --- | --- | --- |
| 01–03 | Local sign-in, forgot password and reset with terminal recovery | `01-login.png`, `02-forgot.png`, `03-reset.png` |
| 04 | Summary counts, website overview, quick links and recent changes | `dashboard-1440.png`, `dashboard-768.png` |
| 05–08 | Profile and hero, About, Expertise, Skills and Tools | `02-profile.png` through `05-skills.png` |
| 09–12 | Searchable project list, case-study editor, gallery and links tab, filtered empty state | `06-projects.png`, `07-projects-projects-3-edit.png`, `11-gallery.png`, `12-empty.png` |
| 13–18 | Work, education and organization lists and editors. Committees have a separate collection. | `08-experience.png` through `13-organizations-organizations-1-edit.png` |
| 19–22 | Credential and publication views | `14-certifications.png` through `17-publications-publications-1-edit.png` |
| 23–24 | Media grid and list, upload, replacement, asset details and picker | `18-media.png`, `24-upload.png` |
| 25–28 | Contact and social links, SEO and site settings, saved draft preview, account | `19-contact.png` through `22-account.png`, `27-preview.png` |
| 29–30 | Keyboard-accessible delete and unsaved dialogs with focus return | `29-delete.png`, `30-unsaved.png` |
| 31–32 | Loading skeleton, route recovery, form errors, feedback, common controls and styles embedded in the workflows | Admin route boundaries and component styles, `31-validation.png` |
| 33–35 | Mobile dashboard, modal navigation drawer and responsive project editor | `dashboard-390.png`, `drawer-390.png`, `editor-390.png`, tablet equivalents at 768 px |

The reviewed screenshots show the same desktop hierarchy and paired panels, with stacked forms and a two-column metrics grid on mobile. Long employer names remain readable with contained table scrolling. The layout accounts for Karina’s actual content and uses local recovery instructions. The component kit and temporary loading state have no standalone admin pages. The comparison was visual, without a pixel-identity claim. The protected studio previews are `studio-1440.png`, `studio-768.png` and `studio-390.png`. These show a test edit of the display name and portrait. All evidence is local and excluded from Git.

## File inventory

| Group | Created or updated files |
| --- | --- |
| CMS domain and data | `src/cms/model.ts`, `validation.ts`, `seed.ts`, `repository.ts`, `site.ts`, `auth.ts`, `session.ts`, `upload.ts`, `export.ts` |
| Admin views | `src/components/admin/Access.tsx`, `Workspace.tsx`, `Lists.tsx`, `Editor.tsx`, `Media.tsx`, `shared.tsx`, `admin.css` |
| Protected routes | `src/app/admin/[[...path]]/{page,loading,error}.tsx`, `src/app/admin/site/[[...path]]/page.tsx`, `src/app/api/admin/[operation]/route.ts`, `src/app/api/media/[id]/route.ts` |
| Public routes | `src/app/{page,layout}.tsx`, `robots.ts`, `sitemap.ts`, `projects/{layout,error}.tsx`, `projects/[slug]/page.tsx`. Archive page and loading boundary moved into `projects/(archive)/` so case-study redirects and 404s can set the HTTP status before streaming. Public paths are unchanged. |
| Public components | `src/components/{PublicSite,Hero,Navigation,PortraitStage}.tsx`, `PortraitStage.module.css`, `home/{Footer,Interactions,PortfolioSections,Timeline}.tsx`, `projects/{Archive,Gallery,ProjectCards}.tsx`, `src/content/schema.ts`, `src/lib/seo.tsx` |
| Assets | Added `public/images/hero/studio-mask.svg`. Moved the existing icon from `src/app/icon.svg` to `public/icon.svg` to support a CMS override and preserve the original URL. |
| Tooling and deployment | `scripts/cms.ts`, `supabase/migrations/20261222000100_portfolio.sql`, `package.json`, `package-lock.json`, `next.config.ts`, `.env.example`, `.gitignore`, `.vercelignore`, `README.md`, `DEPLOYMENT.md`, `CMS.md`. Added Lucide React and pdf-lib. |
| QA | `unit/cms.test.ts`, `cms-tests/cms.spec.ts`, `playwright.cms.ts`, `tests/projects.spec.ts`, `qa/disclosures.mjs`, `qa/repository.mjs`, `qa/release.mjs` |

## Supabase and Vercel

See [the hosted CMS guide](SUPABASE.md) for the three migrations, operator-only data transfer, setup, QA and rollback. Use `npm run cms:migrate -- --dry-run` for the transfer inventory. Old exports and SQL snapshots predate media verification and must never be applied directly.

## Original local validation report

The [local screenshot gallery](review/cms/index.html) opens 43 Chromium captures at their original resolutions. Dashboard captures are 1440 × 1040, 768 × 1040 and 390 × 844. The private portrait previews use those same widths at 900 px height. The gallery and logs remain on this workstation. Run the suites in [README.md](README.md) to regenerate the browser evidence. Stop any other Next development server for this checkout before running `npm run test:cms`.

| Validation | Status | Evidence |
| --- | --- | --- |
| Clean dependency install | Passed | `npm ci --no-audit --prefer-offline` installed 367 packages. The project remains on Node 22. ESLint 9 emitted a deprecation notice. |
| Lint, TypeScript and unit tests | Passed | `npm run lint`, `npm run typecheck` and `npm run test:unit`. 20 passed, zero skipped. Includes seed integrity, both publication credits, all modules, drafts, order, redirects, media, PDFs, validation and the existing contact contract. |
| Local editor and integration tests | Passed | `npm run test:cms` passed 6 of 6 in Chromium. Tests run on port 3459 in a separate database. They cover unauthenticated access, wrong-origin refusal, login, logout, recovery, account editing and revocation, persistence, media use, invalid input, preview, local publishing and contacts. |
| Local editorial lifecycle | Passed | The suite created, duplicated, renamed, archived and deleted project records. It checked private and public media access, HTTP 308 and 404 behavior, published profile and experience changes, a company logo, all remaining sections, footer, favicon and SEO. An intentionally aborted request verified that retry saves the retained draft and reseeding preserves it. |
| Admin keyboard and responsive behavior | Passed | Checked drawer focus return, dialog cancellation, unsaved edits and document width. Axe checks ran on dashboard, projects and profile. Repeated project navigation exposed a hydration race. Controls are now inert until React is ready and the delete confirmation test passed. |
| Production browser regression suite | Passed | `npm test` passed 123 of 123 across Chromium, Firefox and WebKit. The final admin hydration guard was followed by another production build and three passing targeted production access checks. |
| Expanded content and slides | Passed | `node qa/disclosures.mjs` passed 18 checks across three engines at 360, 390, 768, 1024, 1440 and 1920 px, with Axe at 390 and 1440. The old disclosure check was corrected for the three-entry initial view and all nine CV roles. `node qa/karina.mjs` passed 120 slide and viewport checks. |
| Builds, metadata and route privacy | Passed | Next 16.5.3 built 17 static outputs. `node qa/release.mjs` checked 12 public pages and 58 URLs. An isolated build using the reserved test origin produced 12 sitemap entries. The restored noindex build produced zero. The final check scanned 225 files and found no blocked private paths in server build traces. |
| Repository hygiene | Passed | `git diff --check`, `node qa/repository.mjs` and `node qa/repository.mjs --worktree` passed. The working-tree check included 172 files, 144 imports and 60 asset references. The index and worktree were checked separately without staging. |
| Seed and export | Passed | Two seed runs returned 91 records. Verified 44 assets, original public portrait, imported studio photo, 20 project slides, 58 project sections, nine work roles, two co-author credits and no login or session tables in generated SQL. |
| PostgreSQL migration rehearsal | Passed | A fresh local PostgreSQL 18.6 database used stand-ins for Supabase Auth and Storage. A transactional extra draft made 11 projects. With row security active, anon and ordinary authenticated users read 10. Ordinary users read zero private media records. An allowlisted test admin saw all 11 projects and 44 media records and could update the draft. The test rolled back and the server was stopped. |
| Interaction sampling | Passed | `node qa/interactions.mjs` measured the local Chrome build. Homepage interaction samples were 352 ms at 390 px and 176 ms at 1440 px. Archive samples were 48 ms at both widths. The narrow homepage warrants further profiling. These are local observations, with no field-performance certification. |
| Physical devices, hosted services and live delivery | Not Yet Verified | Browser sizes were emulated. The CMS workflows were exercised in Chromium. Hosted Supabase, remote Storage, Auth redirect delivery, Vercel runtime, real email and production traffic remain untested. |

Tests and file scans are scoped to the exercised workflows. The development server emitted Node's experimental SQLite warning and an image-loading advisory for the first employer mark in an editor. Automated checks do not replace manual assistive-technology testing or a security review of a future hosted adapter.

Local evidence includes `.qa/cms-workflows.log`, `.qa/cms-unit.log`, `.qa/cms-public-suite.log`, `.qa/cms-production-access.log`, `.qa/cms-final-build.log`, `.qa/cms-indexable-release.log`, `.qa/cms-release.log`, and `review/karina/{layouts,disclosures,interactions}.json`. See Local startup above for the current two-account setup.
