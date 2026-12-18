# Karina Wahyu | Deployment guide

The repository root contains the Next.js project. Keep the GitHub push and Vercel deployment separate. A [connected production branch](https://vercel.com/docs/git) can publish automatically on push. Confirm approval and check external integrations before proceeding.

## GitHub

The initial files are staged on main. Review the index from the project directory. Run the commit and push commands only after approval. Use an empty repository owned by the intended GitHub account. Leave GitHub's README, license and ignore templates unchecked when creating it.

```powershell
git status --short --branch
git remote -v
git diff --cached --stat
git diff --cached --check
node qa/repository.mjs
```

Resolve any check failures before continuing. The following PowerShell block requires an empty destination, a checked index and no existing remote. It does not force a push.

```powershell
if (git remote) { throw "Inspect the existing remote before continuing" }
$repo = Read-Host 'Enter the verified GitHub HTTPS clone URL ending in .git'
if ($repo -notmatch '^https://github\.com/[a-zA-Z0-9-]+/[a-zA-Z0-9._-]+\.git$') { throw "Check the repository URL" }
$refs = git ls-remote --refs $repo
if ($LASTEXITCODE -ne 0 -or $refs) { throw "Stop and review repository access or existing history" }
node qa/repository.mjs
if ($LASTEXITCODE -ne 0) { throw "Index inspection failed" }
git diff --cached --check
if ($LASTEXITCODE -ne 0) { throw "Inspect staged changes" }
git commit -m "Prepare Karina Wahyu portfolio for Vercel"
if ($LASTEXITCODE -ne 0) { throw "Commit failed" }
git remote add origin $repo
if ($LASTEXITCODE -ne 0) { throw "Check the remote" }
git remote -v
git push -u origin main
```

Authenticate with the system credential manager. Never put a token into the clone URL. If the remote already has history, fetch and review it separately. Do not overwrite it. No staging of the entire working directory is necessary.

## Vercel settings

After deployment approval, import the verified GitHub repository. The first import can create a production deployment. Configure settings before clicking Deploy.

| Setting | Value |
| --- | --- |
| Framework | [Next.js](https://vercel.com/docs/frameworks/full-stack/nextjs), App Router |
| Root directory | Repository root `./` |
| Production branch | `main` |
| Node.js | [22.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), also in package.json |
| Package manager | [npm](https://vercel.com/docs/package-managers), package-lock.json v3 |
| Install | Auto-detected npm default. Use `npm ci` for strict lockfile installs. |
| Build | Default `npm run build` |
| Output | Next.js default. Leave the override off. |
| Server | Node.js route handler for `POST /api/contact`. Keep the server runtime and SSR support. |

No custom routes, static export, database, CMS, standalone server command or vercel.json are necessary.

## Environment

| Variable | Scope and value |
| --- | --- |
| SITE_URL | Production only. Set the final HTTPS origin including scheme, with no path, query, credentials or fragment. Required for indexing and absolute social URLs. |
| CONTACT_TO | Server only. Use `nyambik132@gmail.com` as the temporary recipient. Optional while delivery is disabled. |
| PORTFOLIO_PREVIEW | Leave unset or use `0`. Actual Vercel production excludes preview records. |
| TRUST_REAL_IP | Leave unset or use `0`. |
| CONTACT_PROVIDER, RESEND_API_KEY, CONTACT_FROM | Leave all three unset in every environment. |
| VERCEL_ENV | [Vercel system variable](https://vercel.com/docs/environment-variables/system-environment-variables). Leave automatic system variables enabled. |

The public address in [profile.ts](src/content/profile.ts) feeds the hero and contact section. The footer has no email destination. The server recipient and the public address are independent. Keep the temporary address, tests and example synchronized when replacing it. Use the platform's server settings for any future provider secrets. The copy-draft workflow works without email delivery. An otherwise valid submission to the unconfigured API returns 503. No delivery success should be claimed without real confirmation.

Default local builds and preview environments block indexing. For a local production metadata check, set `SITE_URL` to `https://portfolio.invalid` in a disposable shell, run `npm run build` and `node qa/release.mjs`, then clear the value and rebuild. Never publish this test origin. Rebuild after changes to the origin or provider settings.

## Release checklist

- Confirm rights to publish the portrait and dashboard crops. Keep raw files, reviews and local environment files outside the Git index. Check the [project inventory](src/content/projects.ts).
- Run the [local checks](README.md) and review `node qa/repository.mjs` from the repository root. Check the verified GitHub owner, repository and branch.
- Obtain explicit approval before a push and before a Vercel import or deployment.
- On the authorized host, verify the canonical host, HTTPS redirects, 12 sitemap URLs, robots, share images, JSON-LD, ten case studies, navigation, contact fallback and missing paths. Verify different physical devices.
- Before any future provider activation, add shared rate limiting at the edge if needed. In-memory limits apply separately per server instance. Confirm the authorized sender and destination before any separately approved live mail test.
