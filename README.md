# Karina Wahyu | Portfolio

This Next.js App Router site uses React, TypeScript, CSS Modules, local fonts and Zod. The homepage links to a searchable archive at `/projects` and ten static case studies. The only server endpoint for contact is `POST /api/contact`. No database or CMS is required.

See [GitHub and Vercel preparation](DEPLOYMENT.md) for the release settings and manual release steps. The source portfolio, historical audits and screenshots stay local.

## Run locally

Use Node 22.x and npm with the committed lockfile. Run `npm ci` on a fresh checkout, then `npm run dev -- --hostname 127.0.0.1`. Keep the private portfolio PDF, certificate scans, raw exports and credentials outside `public`. Any file under `public` is directly accessible regardless of publication status.

For browser tests, leave `SITE_URL` empty, use `PORTFOLIO_PREVIEW=0` and keep email delivery disabled. Install the Playwright engines once with `npx playwright install chromium firefox webkit`. Run these commands from the project root.

```powershell
npm run lint
npm run test:unit
npm run build
npm run typecheck
npm test
node qa/karina.mjs
node qa/disclosures.mjs
node qa/release.mjs
```

Playwright starts an optimized server on loopback port 3418. The standalone checks use 3427 in sequence. They check all case study slides and expanded homepage sections at six widths and inspect public output, retired URLs, canonical and social metadata, JSON-LD, robots and sitemap. Screenshots go to `review/karina/<engine>/`.

## Editing and artwork

- Edit the proposed headline separately in [profile.ts](src/content/profile.ts). The PDF supplies the social URLs. The temporary public address is `nyambik132@gmail.com`. Keep both mailto links and the server recipient in sync. Leave missing links null. Downloads require an approved document.
- [home.ts](src/content/home.ts) holds profile copy, tools, skills, work history, committees, credentials and publications. Use the source's date precision. Do not infer years from data coverage.
- [projects.ts](src/content/projects.ts) maps pages 13–22 to ten slugs. The first gallery image is the cover. Keep source page, alt text and methods accurate. Only add a limitation, project date or external link with supporting evidence. Update route and gallery expectations in tests and QA scripts if the inventory changes.
- [schema.ts](src/content/schema.ts) validates records. Standard builds show published records. Development and explicit preview builds can show preview records. Drafts are withheld. Rebuild when changing data or configuration.
- The portrait uses a traced silhouette, a separate torso mask and shared optical frame passes. Replace the PNG and retrace its mask together when an original photograph arrives. Review desktop and mobile before accepting the crop. The optimized assets and masks in `public/` are sufficient for builds.
- Run `node artwork/karina-social.mjs` for the share card and `node artwork/logos.mjs` for SVG logos. The ArcGIS raster comes from the supplied portfolio. Icons use [SVG Logos](https://github.com/gilbarbara/logos), [Devicon](public/logos/devicon-LICENSE.txt) and [VSCode Icons](public/logos/vscode-icons-LICENSE.txt). Trademarks belong to their respective owners.

## Configuration and release gates

See [.env.example](.env.example). Set only the recipient in ignored `.env.local` during review. The public email link is independently defined in the profile. Without valid server configuration the form copies a local draft and the API refuses delivery. Never expose provider credentials to the browser. Before enabling Resend, authorize the sender, configure the server variables, rebuild and confirm receipt in an authorized test. Acceptance alone cannot prove delivery.

The per-process limiter resets on restart and does not coordinate across workers. Keep `TRUST_REAL_IP=0` unless a trusted proxy replaces that header and prevents direct access. For multiple instances or serverless deployments, enforce shared limits at the edge.

With no public origin, the site omits absolute metadata URLs, sets noindex, returns an empty sitemap and blocks crawling. Set `SITE_URL` to the approved HTTPS origin before a public build. To exercise indexing locally, use the reserved `https://portfolio.invalid` for both the build and release check, clear it and rebuild afterwards. No deployment is authorized.
