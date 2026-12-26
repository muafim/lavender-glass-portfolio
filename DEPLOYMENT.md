# Karina Wahyu portfolio deployment

This guide prepares a separate Vercel Preview against the verified staging project. It does not authorize a push, deployment, change to the existing live site, or modification of production data. See the [staging evidence](SUPABASE-STAGING-REPORT.md) and [production bootstrap plan](SUPABASE-PRODUCTION-PLAN.md).

## Release gates

- Obtain approval for the destination GitHub repository, release branch, separate Vercel project and exact HTTPS Preview origin. Do not connect the existing live project or push to its production branch.
- Verify the staging project is `karina-portfolio-staging`, ref `ytrsbbuezftkjtgsyokp`. Review the remaining Auth password-protection finding in the [Security Advisor report](SUPABASE-STAGING-REPORT.md).
- Configure the Preview environment and exact Auth callback before accepting a Preview for use. A branch alias can be selected after the first approved deployment; do not use a wildcard callback.
- Production requires a separate Supabase project, approved canonical origin and separately reviewed bootstrap. Never point Production at staging.

## GitHub review and push

The current local branch is `main` and its recorded origin is `https://github.com/muafim/lavender-glass-portfolio.git`. Preserve existing history. Check connected GitHub/Vercel automations before pushing. This repository contains uncommitted changes, including new files.

Run the local review first.

```powershell
git status --short --branch
git remote -v
git diff --check
node qa/repository.mjs --worktree
if ($LASTEXITCODE) { throw 'Inventory check failed' }
```

Only after approval to create a branch and commit, confirm the origin and stage the reviewed files. The following stages all non-ignored changes, so inspect the status first and stage explicit paths instead if anything is unrelated.

```powershell
$repo = 'https://github.com/muafim/lavender-glass-portfolio.git'
if ((git remote get-url origin) -ne $repo -or (git remote get-url --push origin) -ne $repo) { throw 'Review origin' }
git switch -c release/karina-cms-preview
if ($LASTEXITCODE) { throw 'Branch creation failed' }
git add -A
node qa/repository.mjs
if ($LASTEXITCODE) { throw 'Staged inventory check failed' }
git diff --cached --stat
git diff --cached --check
if ($LASTEXITCODE) { throw 'Staged diff check failed' }
```

Inspect the staged diff and verify private files are absent. If the branch already exists, stop and inspect it. After separate approval to push publicly, commit and push only the release branch.

```powershell
git commit -m "Prepare Karina portfolio CMS preview"
if ($LASTEXITCODE) { throw 'Commit failed' }
git push -u origin HEAD
if ($LASTEXITCODE) { throw 'Push failed' }
```

Use the system credential manager. Do not put tokens in URLs, force-push, or merge into `main` as part of Preview preparation.

## Vercel Preview

Create a separate Vercel project only after approval. Import the reviewed repository and select the release branch for a Preview deployment. Check the import flow carefully because an initial import may create a Production deployment. If that cannot be prevented, stop and obtain approval for the exact isolated deployment setup. Do not attach the live domain.

| Setting | Value |
| --- | --- |
| Framework | Next.js App Router |
| Root | Repository root `./` |
| Node.js | 22.x |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | Next.js default |
| System variables | Enabled |

No `vercel.json` is required. Keep Node.js route handlers and the Next.js proxy enabled. Configure these values in Vercel Settings → Environment Variables, scoped to **Preview** and the approved branch where possible.

| Variable | Preview |
| --- | --- |
| `CONTENT_BACKEND` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | HTTPS origin for ref `ytrsbbuezftkjtgsyokp` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Staging publishable key, entered privately |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Unset unless using the legacy anon key instead |
| `AUTH_PREVIEW_ORIGIN` | Exact approved HTTPS Preview origin, without a path |
| `SITE_URL` | Unset |
| `PORTFOLIO_PREVIEW`, `TRUST_REAL_IP` | `0` |
| `CONTACT_TO` | `karinawys24@gmail.com` |
| `CONTACT_PROVIDER`, `CONTACT_FROM`, `RESEND_API_KEY` | Unset |
| `CMS_INSTANCE`, `CMS_MIGRATION_EMAIL` | Unset |

Never add service-role keys, database passwords, Auth passwords or management tokens to Vercel. The publishable key is intended for the public client. Email delivery remains disabled and a valid contact submission returns 503 until a provider is separately approved and configured.

In staging Supabase → Authentication → URL Configuration, add the exact approved origin followed by `/auth/callback` to Redirect URLs. Retain the existing Site URL and existing approved local redirects. Set `AUTH_PREVIEW_ORIGIN` to the same origin and redeploy the Preview after an environment change. Use that origin for login and recovery. Do not add wildcard domains. Configure authorized Auth SMTP before verifying real recovery delivery.

On the approved Preview, check the homepage, all ten case studies, search and filters, CMS login with each owner in independent sessions, media and publication. Use a reversible draft on staging and inspect the audit entry. Confirm empty project links produce no actions and public contact is `karinawys24@gmail.com`. Confirm anonymous and non-admin writes are denied. Do not send contact email. Record results before requesting a production release.

## Production

Use a distinct Supabase project and the [production bootstrap plan](SUPABASE-PRODUCTION-PLAN.md). Scope Production variables separately. Set `SITE_URL` to the approved HTTPS canonical origin, leave `AUTH_PREVIEW_ORIGIN` unset, and register only the production callback in the production project. Keep indexing and live-domain changes gated until content and deployment approval.
