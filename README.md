# Karina Wahyu | Portfolio

This Next.js App Router site uses React, TypeScript, CSS Modules, local fonts and Zod. It includes a searchable archive, ten original case studies and a portfolio CMS. Supabase provides hosted content, authentication and media. Local development defaults to SQLite. An offline production build outside Vercel uses the read-only source portfolio if no backend is selected.

Start with [Supabase setup, migration, tests and rollback](SUPABASE.md). See the [integration report](SUPABASE-REPORT.md) for tested scope. The [local CMS guide](CMS.md) covers editing, the design inventory and SQLite recovery. No hosted migration or deployment has been performed.

See [GitHub and Vercel preparation](DEPLOYMENT.md) for the release settings and manual release steps. The source portfolio, historical audits and screenshots stay local.

## Run locally with SQLite

Use Node 22.18.x or a newer 22.x release with the committed npm lockfile. Keep private files outside `public`. Put the supplied studio WebP in the local folder specified in [CMS.md](CMS.md) before the first seed.

```powershell
npm ci
npm run cms:setup -- karinawys24@gmail.com  # only if this local account is unconfigured
npm run dev -- --hostname 127.0.0.1
```

Save the initial password privately. Open [local sign-in](http://127.0.0.1:3000/admin/login). Publishing updates the local site only. Stop the dev server before running the CMS browser suite.

For the standalone public browser suite, set `$env:CONTENT_BACKEND='source'` in a disposable PowerShell session, leave `SITE_URL` empty, use `PORTFOLIO_PREVIEW=0` and keep email delivery disabled. Install the Playwright engines once with `npx playwright install chromium firefox webkit`. Run these commands from the project root.

```powershell
npm run lint
npm run test:unit
npm run test:cms
npm run build
npm run typecheck
npm test
node qa/repository.mjs --worktree
node qa/karina.mjs
node qa/disclosures.mjs
node qa/release.mjs
```

Playwright starts an optimized server on loopback port 3418. The standalone checks use 3427 in sequence. They check all case study slides and expanded homepage sections at six widths and inspect public output, retired URLs, canonical and social metadata, JSON-LD, robots and sitemap. Screenshots go to `review/karina/<engine>/`.

## Editing and artwork

- Use the admin profile and contact editors for routine local changes. [profile.ts](src/content/profile.ts) supplies initial identity and social URLs. The [public address](src/content/contact-email.ts) `karinawys24@gmail.com` is independent of both administrator identities. Delivery requires the same recipient. Downloads require an approved document.
- [home.ts](src/content/home.ts) holds profile copy, tools, skills, work history, committees, credentials and publications. Use the source's date precision. Do not infer years from data coverage.
- [projects.ts](src/content/projects.ts) maps pages 13–22 to ten slugs. The first gallery image is the cover. Keep source page, alt text and methods accurate. Only add a limitation, project date or external link with supporting evidence. Update route and gallery expectations in tests and QA scripts if the inventory changes.
- [schema.ts](src/content/schema.ts) validates source records. [validation.ts](src/cms/validation.ts) validates edits. Only authenticated admins can access saved drafts through the private preview. Rebuild when changing source data or configuration.
- The portrait uses a traced silhouette, a separate torso mask and shared optical frame passes. Replace the PNG and retrace its mask together when an original photograph arrives. Review desktop and mobile before accepting the crop. The optimized assets and masks in `public/` are sufficient for builds.
- Run `node artwork/karina-social.mjs` for the share card and `node artwork/logos.mjs` for SVG logos. The ArcGIS raster comes from the supplied portfolio. Icons use [SVG Logos](https://github.com/gilbarbara/logos), [Devicon](public/logos/devicon-LICENSE.txt) and [VSCode Icons](public/logos/vscode-icons-LICENSE.txt). Trademarks belong to their respective owners.

## Configuration and release gates

See [.env.example](.env.example). Keep local configuration in ignored `.env.local`. The public email is read-only in Contact & Social Links. [Supabase configuration](SUPABASE.md) is mandatory for Vercel. Without valid server configuration the form copies a local draft and the API refuses delivery. Never expose provider credentials to the browser. Before enabling Resend, authorize the sender, configure the server variables, rebuild and confirm receipt in an authorized test. Acceptance alone cannot prove delivery.

The per-process limiter resets on restart and does not coordinate across workers. Keep `TRUST_REAL_IP=0` unless a trusted proxy replaces that header and prevents direct access. For multiple instances or serverless deployments, enforce shared limits at the edge.

With no public origin or CMS canonical override, the site omits absolute metadata URLs, sets noindex, returns an empty sitemap and blocks crawling. Set `SITE_URL` to the approved HTTPS origin before a public build. To exercise indexing locally, use the reserved `https://portfolio.invalid` for both the build and release check, clear it and rebuild afterwards. No deployment is authorized.
