# Karina Wahyu · Supabase operations

**Release status.** The base migrations and both reviewed writers have been applied to the approved staging project. [Hosted staging verification](SUPABASE-STAGING-REPORT.md) supersedes the original local rehearsal report. Do not reapply migrations to staging. Preview and production deployment remain on hold pending approval. See the [production bootstrap plan](SUPABASE-PRODUCTION-PLAN.md).

See the [phase report, tested scope and local reproduction steps](SUPABASE-REPORT.md).

## Staging write gate

The [two-step SQL review](supabase/review/README.md) records the writers installed on staging. The historical migrations alone still contain the previous full-snapshot writer and must never be used as the final writer for a new environment. Do not run a migration push, invoke the old writer, or reuse the staging-specific preflight on production. A separately reviewed production bootstrap is required.

## What changed

The public portfolio address is fixed at `karinawys24@gmail.com` in the seed, contact editor, migration and server delivery guard. It is independent of the current administrator. Draft and published SQLite contact versions are normalized during transfer. A conflicting remote destination is blocked pending review. The schema migration does not update any existing remote contact rows.

The original editor stored a versioned snapshot, uploaded bytes, login material, sessions and local recovery codes in SQLite. Some seeded media came from the public tree and the studio portrait came from an uploaded local file. The earlier SQL defined a relational model without a working application adapter. The public site previously used the seed for production. The [local editor guide](CMS.md) still applies when SQLite is selected.

- The hosted path uses the [Supabase repository](src/cms/supabase.ts), [generated database contract](src/cms/database.types.ts) and [official JS and SSR clients](src/cms/ssr.ts). Vercel requires explicit Supabase configuration. The local SQLite opener refuses production. The application performs no CMS disk writes on Vercel. Original artwork, typography, masks and other bundled site resources remain in the project.
- Public rendering uses a cookie-free anonymous client, uncached reads and per-request React memoization. Publishing revalidates the root layout. Reloading retrieves the committed version. The editor preview uses separate authenticated reads. New slugs, redirects, project metadata, sitemap and robots resolve at request time. No persistent cache contains private previews.
- [Migration 1](supabase/migrations/20261222000100_portfolio.sql) creates 19 content tables and the media catalog. Each record stores its ID, status, sort order, dates and typed application fields. Projects join sections, ordered gallery media and redirect aliases. Profile and hero, organization and role, skills and tools are split during export and reunited on read. About, expertise, work, education, committees, credentials, publications, contact/social links and website/SEO settings retain their editor fields.
- [Migration 2](supabase/migrations/20261223000100_live_repository.sql) adds media fields, a private revision, editor ordering, usage records and four RPCs. A single checked transaction locks the revision, validates related rows and object paths, replaces the small content graph and increments the revision. An old revision is rejected. Reload and reconcile instead of retrying a stale edit. This design trades full-snapshot writes for consistency on a small portfolio.
- [Migration 3](supabase/migrations/20261224000100_two_administrators.sql) binds each of the two administrator slots to a unique email and Auth UUID. The database checks confirmation, active status and matching current email on each permission check. A previous UUID-only entry remains inactive until explicitly bound. The new transaction wrapper records CMS mutations in a private audit table.
- Supabase Auth owns hosted accounts. The Next.js 16 proxy refreshes cookies on editor requests. They are HTTP-only, SameSite Lax and Secure on HTTPS. Remember Me controls persistence. The server verifies the user and a protected UUID allowlist before rendering private data or changing it. The API validates origin and the editor header. No public sign-up route exists. Disable sign-ups in Auth as well. Follow [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) and [password authentication](https://supabase.com/docs/guides/auth/passwords).
- [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) applies to all 20 exposed tables. Anonymous visitors and ordinary users can read published rows only. Hidden contact data, the media library, editor state and role assignments remain private. Only an enabled admin can read the draft graph or execute a commit. Direct table mutations are revoked from both application roles. Roles come from the private schema. Keep it out of the Data API exposed schemas.

## Start the existing local site

In PowerShell with Node 22.18+ in the 22.x line, use the existing SQLite administrator. Stop any running Next process for this project before reinstalling on Windows. Skip `npm ci` when the lockfile is already installed.

```powershell
Set-Location -LiteralPath 'D:\porto\glass portfolio'
npm ci
$env:CONTENT_BACKEND = 'sqlite'
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Open [the local editor](http://127.0.0.1:3000/admin/login). Run `npm run cms:setup` only on a fresh local instance. SQLite recovery codes and credentials have no effect on Supabase. Do not run SQLite setup for a hosted administrator.

## Set up an authorized Supabase project

1. From [Supabase Dashboard](https://supabase.com/dashboard) select the intended organization, **New project**, a distinct staging name and a region near the intended server region. Generate a unique database password and save it privately. Create the project. Later use an independent project for production. Verify the project reference on every setup screen.
2. Open **Connect** and copy Project URL. In **Project Settings → API Keys** select the publishable key. If only legacy keys are available use the `anon` key with the alternative variable below. [API key guidance](https://supabase.com/docs/guides/api/api-keys) explains the distinction. No database password, JWT signing secret, service-role or secret API key belongs in the application. Enable the Data API for `public`.
3. In **Authentication → Sign In / Providers** enable Email with passwords. In the user sign-up settings turn off **Allow new users to sign up**, anonymous sign-ins and unused providers. Keep email verification and secure email changes enabled. Review [Auth settings](https://supabase.com/docs/guides/auth/general-configuration) and configure Auth rate limits. Configure an authorized mail sender under Auth SMTP settings before relying on recovery. [Default SMTP](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients to project team addresses. This is independent of portfolio contact delivery.
4. In **Authentication → URL Configuration**, use the exact origins and redirects below. Save the settings. In **Authentication → Emails → Reset Password**, keep the verification link using `{{ .ConfirmationURL }}`. The application uses PKCE, so the link must open in the browser profile that requested it. [Redirect URL guidance](https://supabase.com/docs/guides/auth/redirect-urls) covers matching rules.

| Scope | Site URL | Additional allowed redirects |
| --- | --- | --- |
| Local against isolated staging | `http://127.0.0.1:3000` | `http://127.0.0.1:3000/auth/callback` |
| Preview on staging | Fixed approved HTTPS preview origin, or retain local Site URL when sharing staging | Add the exact preview origin followed by `/auth/callback` |
| Production | Approved production HTTPS origin | The same origin followed by `/auth/callback` |

Do not allow wildcard preview or loopback redirects on production. The reset link enters `/auth/callback` and exchanges the code server-side. It redirects to `/admin/reset-password` only for an authorized account. Invalid or expired links return to `/admin/forgot-password?expired=1`.

### Apply the schema once

Inspect migration history, tables, storage buckets and policies first. Stop if an existing project has conflicting objects, manually imported rows or unreviewed permissive policies. Back up the database and Storage separately. Prefer a new staging project.

Use the [migration CLI workflow](https://supabase.com/docs/guides/deployment/database-migrations) from the repository root only after approval. Review the dry run before the last command. Never reset or overwrite a remote project.

```powershell
if (-not (Test-Path -LiteralPath 'supabase/config.toml')) { npx supabase init }
npx supabase login
$projectRef = Read-Host 'Approved Supabase project reference'
npx supabase link --project-ref $projectRef
npx supabase migration list
npx supabase db push --dry-run
# Only after the destination and exact pending files have been approved
npx supabase db push
```

Alternatively on a fresh **Dashboard-only** project, open **SQL Editor → New query**, paste the full first migration from this repository and run it, then repeat for the second and third in filename order. The separate provisioning script is not a migration. Do not run an already applied file. Dashboard SQL does not track CLI history. Reconcile that history before changing to a CLI-managed deployment. Verify under **Table Editor** that the 20 public tables show RLS. In **Storage → Buckets** inspect the five buckets created by the migrations. Do not recreate them, make them public or add permissive default policies.

| Private bucket | Initial contents | Purpose |
| --- | ---: | --- |
| `profile-images` | 2 | Studio and original portrait |
| `company-logos` | 21 | Employer and tool marks |
| `project-images` | 20 | Covers and slides |
| `credentials` | 0 | Approved credential files and public PDFs |
| `website-assets` | 1 | Share image, site graphics and other images |

The [Storage policies](https://supabase.com/docs/guides/storage/security/access-control) permit downloads only for published references or authorized admins. A private bucket does **not** make a document private once linked from published content. Never publish a confidential document. Public artwork already present under `public/` retains its public URLs. Removing a CMS reference cannot retract those bundled files.

Storage paths are immutable `files/<asset-id>.<extension>`. The same-origin route `/api/media/<id>` checks visibility before fetching bytes with the caller's rights. Next Image uses these URLs unoptimized to avoid caching private responses. A replacement gets a new ID and updates working copies. Publish affected entries to switch the live references. Original and referenced files are protected. Remove unused assets through the library. Check for private leftover files if a cleanup warning appears.

Hosted uploads are limited to 4 MiB before and after processing to fit the [default Vercel function limit](https://vercel.com/docs/functions/limitations). Local SQLite and bucket limits are 10 MiB. Check the inventory for larger files before any future migration. Upload PNG, JPEG or WebP, or an approved PDF. Server-side image decoding and PDF checks do not replace malware scanning. Untrusted SVG uploads are rejected.

### Provision the two administrators

Do this only on the explicitly approved target. No user provisioning runs at build time.

1. Confirm the target project reference. Apply the three schema migrations above in order. Leave `portfolio_private` out of all exposed schemas.
2. Under **Authentication → Sign In / Providers**, keep email/password enabled. Disable public sign-ups, anonymous login and unused providers. Check Auth URL Configuration against the exact origin table above. Set up approved Auth SMTP for both addresses before relying on recovery.
3. In **Authentication → Users** find the exact two users below. If either is absent, use **Add user → Create new user** with a different password-manager-generated initial password per person. Never migrate SQLite credentials. Verify mailbox ownership separately. Use Auto Confirm only after independent ownership verification. Check that each record is confirmed, active and has the correct address.
4. Copy the **User UID** from each Auth record. In **SQL Editor → New query**, paste [provision-admins.sql](supabase/provision-admins.sql). Replace `<FIRDAUS_AUTH_UUID>` and `<KARINA_AUTH_UUID>` with the matching UUIDs in the query editor. Keep the quotes. Run the whole script once. It checks both UUIDs and addresses and aborts on a disabled binding, unexpected active administrator or mismatched account. Never use a client request, editable metadata or an email lookup alone to authorize a user.
5. Check that the query returns exactly two enabled rows with the correct pairings. Both roles have identical access to drafts, upload, editing, publishing, archiving and media management. Neither may grant roles or edit the audit log.
6. With permission for real Auth emails, each administrator opens `/admin/forgot-password` in their own browser profile, enters their own email and follows the newest recovery link in the same profile. Set separate strong passwords. Test login, refresh, sign-out and recovery independently. Verify that resetting one account leaves the other session active. Test a third unlisted authenticated user on staging. Verify that authenticated access alone cannot load previews or modify content.

| Auth identity | Verified address | Role |
| --- | --- | --- |
| Muhammad Firdaus Mu'afi | `nyambik132@gmail.com` | Administrator |
| Karina Wahyu Sri Utami | `karinawys24@gmail.com` | Administrator |

### Audit and revocation

An owner can inspect committed CMS events in SQL Editor. The actor comes from `auth.uid()` and the locked private binding. The log stores a revision, actor UUID and address, timestamp and changed table, row ID, state and action. Replacements can appear as uploads and draft changes, and duplicates as new drafts. A rollback creates no committed event. The audit table contains no document bytes, password material or content snapshots. Use [Supabase Auth audit logs](https://supabase.com/docs/guides/auth/audit-logs) for authentication events and match the UUID. A successful CMS transaction records library changes. Independent Storage requests and unsuccessful attempts are outside that log.

```sql
select happened_at, actor_id, actor_email, revision, changes
from portfolio_private.audit_log order by revision desc limit 50;
```

To revoke a specific account after authorization, run the following as a project owner and terminate that user's Auth sessions. A changed email or replacement Auth UUID will also fail the private binding. Review a changed or disabled mapping manually. The provisioning script never silently re-enables one.

```sql
update portfolio_private.admins set enabled = false
where user_id = '<verified-user-uuid>'::uuid returning user_id, enabled;
```

## Connect locally to staging

Stop the SQLite dev server. Preserve existing lines in the ignored `.env.local`. Add or update these entries with staging values from the Dashboard, omitting the angle brackets. Never overwrite the file with the example.

```dotenv
CONTENT_BACKEND=supabase
NEXT_PUBLIC_SUPABASE_URL=https://<staging-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<staging-publishable-key>
SITE_URL=
PORTFOLIO_PREVIEW=0
```

On a legacy project leave the publishable key empty and use `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead. Open a new PowerShell session to avoid stale shell overrides.

```powershell
Set-Location -LiteralPath 'D:\porto\glass portfolio'
$env:CONTENT_BACKEND = 'supabase'
npm run dev -- --hostname 127.0.0.1 --port 3000
```

1. Visit [Forgot Password](http://127.0.0.1:3000/admin/forgot-password) only after approving a real recovery email. Use the confirmed administrator email, follow the newest link in the same browser and set a new password with at least 12 characters, uppercase, lowercase, a digit and a symbol. Never reuse the local password. Successful reset requests do not prove delivery.
2. Sign in at [Admin Login](http://127.0.0.1:3000/admin/login). Check refresh, reload, [Account](http://127.0.0.1:3000/admin/account) and sign-out. An authorized user of an empty database sees an import prompt. Public content needs a completed import. Anonymous visits to `/admin/site` must redirect to login. A user without the allowlist entry must be denied.
3. After import, verify recovery again with explicit permission, including an expired link and access after sign-out. Confirm that the hosted account name and email fields are read-only. Check rate limits and mail audit logs without recording tokens or links.

## Transfer existing content

Freeze local edits. Work from the original SQLite instance. Leave `CMS_INSTANCE` unset for this portfolio. Run the following even before credentials exist.

```powershell
Set-Location -LiteralPath 'D:\porto\glass portfolio'
npm run cms:migrate -- --dry-run
```

Each run first copies the live database through the SQLite backup API. The ignored `.cms/migration-<timestamp>/` directory holds `backup.sqlite`, the destination-normalized `content.json`, the path and SHA-256 `inventory.json` and normalized `batches.json`. Protect the whole directory. **The backup includes local account and session data.** Never upload it, commit it, share it in reports or put it under `public/`. Secure a second offline copy of the original bundled artwork too.

Review the inventory and resolve any missing, altered or unapproved file or broken relationship by ID. The current 16 bundled SVG marks become transparent PNGs for Storage. The original site files are unchanged. PDFs are blocked by default. A future reviewed public PDF requires an explicit `--public-pdf=<asset-id>` on both dry run and apply, plus a published reference. Do not approve private source documents. There are no PDFs in this inventory.

### Approved import only

The content import is separate from the hosted schema migrations. Stop if anyone has edited that destination or if project, account or publication permissions are uncertain. The command below reads settings from `.env.local`, checks the exact target and accepts an administrator password through standard input. Use a private terminal with transcription disabled. Never put the password in a command argument, shell history or environment file.

```powershell
Set-Location -LiteralPath 'D:\porto\glass portfolio'
$target = Read-Host 'Approved Supabase HTTPS origin, without a trailing slash'
$env:CMS_MIGRATION_EMAIL = 'nyambik132@gmail.com'
$initialEncoding = $OutputEncoding
$privateInput = Read-Host 'Supabase administrator password' -AsSecureString
try {
  $OutputEncoding = [Text.UTF8Encoding]::new($false)
  [System.Net.NetworkCredential]::new('', $privateInput).Password |
    node --import tsx scripts/migrate.ts --apply "--target=$target"
  if ($LASTEXITCODE -ne 0) { throw 'Import stopped. Inspect the private inventory and destination.' }
} finally {
  $OutputEncoding = $initialEncoding
  $privateInput.Dispose()
  Remove-Variable privateInput
  Remove-Item Env:CMS_MIGRATION_EMAIL
}
```

The importer signs in through the ordinary Auth client. It sends only media bytes and mapped content. It compares existing records before uploads, refuses divergent targets, verifies file hashes, never overwrites objects, commits relational data in one revision-checked transaction, then compares the complete normalized graph. An identical replay skips inserts and verifies the bytes. A failed upload can leave a private unreferenced object. Retry an unchanged plan or reconcile the specific ID with the owner. An error after the commit can mean the response was lost. Inspect the destination before deciding. There is no force-overwrite option.

Verify 91 logical records and 44 media items for the current snapshot. Relational child rows make raw SQL totals higher. Verify the published portrait, both PDPM entries, project slides, ten original slugs, contact visibility and all SEO output. Treat Supabase as the only editor backend after cutover. SQLite stays intact as a frozen backup. There is no bidirectional sync.

## Vercel configuration

After approval, use **Project → Settings → Environment Variables** and scope each value separately. Keep automatic system variables enabled. Use Next.js, root `./`, Node 22.x, `npm ci`, `npm run build` and the default output. No static export, external media wildcard, service credential or custom routing file is needed. See [Vercel project settings](DEPLOYMENT.md).

| Variable | Preview | Production |
| --- | --- | --- |
| `CONTENT_BACKEND` | `supabase` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | Staging project HTTPS origin | Production project HTTPS origin |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Staging publishable key | Production publishable key |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy alternative only | Legacy alternative only |
| `SITE_URL` | Unset | Approved production HTTPS origin |
| `AUTH_PREVIEW_ORIGIN` | Exact HTTPS preview alias registered above | Unset |
| `PORTFOLIO_PREVIEW`, `TRUST_REAL_IP` | `0` | `0` |
| `CMS_INSTANCE`, `CMS_MIGRATION_EMAIL` | Unset | Unset |
| `CONTACT_PROVIDER`, `CONTACT_FROM`, `RESEND_API_KEY` | Unset | Unset |
| `CONTACT_TO` | Unset | `karinawys24@gmail.com` |

The preview editor accepts the configured alias or, when omitted, the generated `https://<VERCEL_URL>` with matching Auth redirects. Use the same origin throughout sign-in and recovery. Production admin requests must use the approved production host. Check that CMS Settings has no conflicting canonical override. Preview must stay noindex. Contact draft and mailto behavior are independent of Supabase Auth email. Environment changes need a new approved build.

## Deployment and rollback checklist

- [ ] Confirm a staging backup, migration history, private bucket settings, disabled sign-ups, admin identity, rate limits, mail configuration and explicit approval for each remote action.
- [ ] Rehearse migration and repeat validation. Test public, non-admin and admin access with actual Supabase Auth, PostgREST and Storage. Confirm a private file returns 404 anonymously. In staging publish, replace, archive and remove a test item, and check persistence across a server restart. Test an obsolete slug and a broken URL.
- [ ] Compare staging and local designs at desktop, tablet and mobile widths. Verify CMS drafts stay out of public HTML, sitemap, media and social tags. Check HTTPS cookie refresh, recovery, sign-out and user revocation. Confirm private backups and real credentials are absent from artifacts.
- [ ] Verify the Git remote, branch automation, Vercel environment scopes and the last known-good deployment. Retain independent database and Storage snapshots. Obtain separate approval for Git operations and release. Run the production import once after a final source freeze and validate the 12 public URLs before switching traffic.
- [ ] For an application regression, stop edits and restore the prior compatible Vercel deployment and environment. Keep the new project and evidence private. Never enable SQLite on Vercel. For a schema or content problem, restore the pre-change database and matching Storage objects into an isolated recovery project, verify Auth IDs, allowlist and counts, and only then authorize a switch. Do not run destructive SQL against a populated project.
- [ ] To return to local work, stop Next and use the SQLite startup commands above. The original database is untouched. If it needs recovery, preserve the current directory first, restore a verified backup into a **new** alphanumeric `.cms<suffix>/portfolio.sqlite` with Next stopped, set `CMS_INSTANCE` to that suffix, revoke restored sessions and verify files. Reconcile any hosted edits separately before another cutover.
