# Hosted staging verification · Karina portfolio

## Current release preparation

The verified project is [karina-portfolio-staging](https://supabase.com/dashboard/project/ytrsbbuezftkjtgsyokp), ref `ytrsbbuezftkjtgsyokp`. The hosted import and normal writer are installed. The previous incomplete import report below is historical and must not be used as a runbook. No hosted SQL, Auth settings or Storage objects were changed during final deployment preparation.

| Check | Status | Evidence |
| --- | --- | --- |
| Hosted inventory | Passed | Revision 1, 91 logical records, 44 catalog assets and Storage objects, 10 projects and 9 work experiences. The earlier import checked SHA-256 for 43 public objects; the remaining private object is denied to anonymous users. Total Storage bytes were 2,573,975. |
| Admin access | Passed | Two verified UUID bindings. Both owners previously signed in independently. Hosted role-context tests covered equal draft, publish, archive and removal permissions with distinct audit actors. Changes in those tests were rolled back. |
| Public routes | Passed | Previous hosted checks returned the homepage, archive and all ten case studies, with `karinawys24@gmail.com` as contact. Anonymous and non-admin access to private content and commits was denied. |
| Row security | Passed | All 20 public and four private tables have RLS. Client roles cannot directly write content. Five private buckets hold the existing objects. |
| Security Advisor | Reviewed | Three informational no-policy findings concern private admins, audit_log and media_use. No client policy is intended. The public asset definer exposes only readable or admin-authorized asset descriptors. The authenticated commit definer checks a verified, enabled UUID binding and locks the revision before writing. Fixed empty search paths and restricted private writer grants were checked. These intentional warnings remain visible. |
| Leaked-password protection | Not Yet Verified | Advisor reports protection disabled. Enable it in Auth password security if available on the project plan, then rerun Advisor. The available connector cannot change Auth settings. No plan upgrade was made. |
| Vercel Preview | Not Yet Verified | No approved HTTPS Preview origin or Vercel configuration access is available. Set the exact origin and callback after approval, then verify on the deployed Preview. |
| Recovery email delivery | Not Yet Verified | Requires authorized Auth SMTP and an owner-initiated real recovery test. No email was sent during this preparation. |
| Production build | Passed | `npm run build` completed on Next.js 16.5.3 with the staging configuration. The local Windows sandbox initially denied a Turbopack junction; the approved build retry passed. |
| Repository inventory | Passed | `node qa/repository.mjs --worktree` checked 211 files, 187 imports, 60 asset links and 72 public files. `git diff --check` passed. A scan of 167 historical text blobs found no matching secret patterns or restricted paths. Pattern scanning cannot prove absence of all secrets. |

### Security remediation

Review [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) in the staging Dashboard. Enable it if the current plan supports it, then recheck the advisor. Supabase documents availability by plan. If unavailable, record the exception and maintain strong unique passwords and Auth rate limits. Do not upgrade the plan without approval.

The advisor links for intentional findings are [RLS without policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [anonymous definer execution](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) and [authenticated definer execution](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). Opening private policies or revoking the required guarded RPCs would change the application security model. Reassess these grants if the API surface changes.

The hosted migration history includes `portfolio`, `live_repository`, `two_administrators`, `staging_initial_import_only` and `staging_record_scoped_normal_writer`. Do not replay them. Follow [deployment preparation](DEPLOYMENT.md) and the [separate production plan](SUPABASE-PRODUCTION-PLAN.md).

## Historical verification record

The following records the earlier, incomplete first import. Later verification supersedes its blocked status and revision-zero counts.

**Partial. Release blocked.** The verified target is [karina-portfolio-staging](https://supabase.com/dashboard/project/ytrsbbuezftkjtgsyokp), ref `ytrsbbuezftkjtgsyokp`, region `eu-west-1`. The management connection returned ACTIVE_HEALTHY. The API URL matched the local configuration and the project reference returned by Auth. Neither production nor GitHub nor Vercel was changed.

## Current local review

**Waiting for SQL approval.** The hosted rows below describe the previous session. No hosted queries or changes were made in this local review. The last observed state was revision 0 with 44 Storage objects and both administrator bindings. Reconfirm that state before proceeding.

| Validation | Result | Evidence |
| --- | --- | --- |
| Local database, SDK and Chromium | Passed | `npm run test:writers -- --browser` completed 34 checks using PostgreSQL 18.6 and the loopback fixture. See the [SQL review and limitations](supabase/review/README.md). The local log is in `.qa/target-writers.log`. |
| Browser | Passed locally | Both independent logins, session refresh, sign-out, simulated recovery, non-admin denial and publication. The production server returned all 12 canonical pages, including ten case studies with no empty link actions. Two homepage mail links used `karinawys24@gmail.com`. Homepage image decoding and overflow checks passed at 1440, 768 and 390 pixels. |
| Static checks and tests | Passed | ESLint and TypeScript exited 0. All 28 unit tests passed. The Supabase-mode production build used loopback settings. The worktree scanner checked 211 files. |
| Hosted revalidation | Not Yet Verified | Recheck identity, media, Auth sessions, recovery, import and public routes after approval. No real recovery message was sent in the rehearsal. |

## Hosted changes and evidence

| Check | Status | Result |
| --- | --- | --- |
| Identity and project discovery | Passed | The configured publishable key was accepted by Auth. No service credential was used for the app. The hosted preflight found no tables in public or portfolio_private, no migration history, no buckets, no files and no users. |
| Preflight and migrations | Passed | Reviewed all three migrations. Rehearsed in disposable PostgreSQL before the hosted changes. Hosted schema checks were read-only. No linked CLI dry run was available. Applied all three through the Supabase migration connector. |
| Tables, permissions and policies | Passed | All 20 public and 4 private tables have RLS enabled. 39 public policies. No direct application-role writes on these tables. No client access to the allowlist or audit table. Four Storage policies on objects. |
| Private buckets | Passed | profile-images, project-images, company-logos, credentials and website-assets exist. Each is private with a 10 MiB bucket limit and a PNG/JPEG/WebP allowlist. Only credentials permits PDFs. The application has a lower hosted upload cap. |
| Anonymous reads | Passed | Hosted projects and public read RPC returned HTTP 200 with zero projects. Media catalog and editing RPC returned HTTP 401 with PostgreSQL code 42501. Anonymous bucket listing returned no buckets. |
| Ordinary authenticated role | Passed for database reads | The real database role with no administrator binding returned false from the admin check. Private reads and direct allowlist access were denied. No live third-user session was created. |
| Ordinary authenticated write | Not Yet Verified | Automatic approval review rejected a direct non-admin commit test because it invokes a write-capable function. Reviewed grants and the private administrator gate. The negative write test passed in disposable PostgreSQL only. |
| Security advisor | Review | The advisor flagged RLS tables with no policies and security-definer functions callable by application roles. The allowlist, audit and usage tables intentionally deny direct client access. The public asset function checks visibility or administrator access. The authenticated commit wrapper checks the verified binding. Neither role can call the underlying private writer. Recheck after provisioning. |
| Auth configuration | Passed for provider flags | After the owner saved the settings, the live Auth endpoint confirmed public signup disabled, anonymous sign-in disabled, email enabled and automatic confirmation disabled. Redirect settings and mail delivery require separate verification. |
| Administrator onboarding | Passed | Both verified, active email identities matched the two allowed addresses. The owner provisioning transaction recorded two distinct UUID bindings. Both identities passed the administrator check and editor read under the hosted authenticated database role. Both have access to the same commit RPC and the Storage insert privilege. An unbound UUID failed the admin check and was denied the editor read. These role checks do not establish successful password login. |
| Project link storage | Passed in a rolled-back hosted transaction | The anonymous read RPC returned the exact GitHub, document, presentation and demo URLs for a full set. It returned the two expected URLs for a partial set and no populated links for an empty set. Draft rows were absent. |
| Administrator database permissions | Passed in a separate rolled-back transaction | Under the hosted authenticated role, each approved UUID completed draft, publish, archive and removal through the regular commit RPC. Both publication reads matched all four URLs. Eight transient audit entries covered two actors. Anonymous contact matched the approved address. Rollback restored revision 0, with zero audit rows, projects or files. These tests used transaction-local role contexts, separate from real browser sessions. |
| Browser authentication | Passed | Both approved accounts signed in with independent browser sessions. Hosted Auth showed two users with successful logins and two active sessions. Earlier terminal attempts failed. Sign-out and recovery remain separate checks. |
| Hosted Storage | Passed | Firdaus's authenticated session uploaded 44 files. The importer verified each download against the local SHA-256 before calling the commit RPC. The read-only recheck found all 44 bucket, path and size matches with zero extras and 2,573,975 total bytes. |
| Data import | Failed | Hosted PostgREST rejected the commit with HTTP 400. PostgreSQL logged “DELETE requires a WHERE clause”. Revision stayed at 0. All 20 public tables, media_use and the audit log were empty. Storage uploads remain intact. |
| Proposed repair | Not Yet Verified | The broad migration was declined. No new migration was applied. Neither proposed writer has been installed on staging. Local results are recorded separately. See the [SQL review](supabase/review/README.md). |
| Staging-backed production server on loopback | Not Yet Verified for public pages | The new production build and local login page passed. At the initial empty-state check public pages could not load without the first import. |
| Recovery | Not Yet Verified | A local invalid callback redirected to the expired-link screen. No real email was sent and no real password was reset. |

### Migration history

| Local version | Hosted version | Name |
| --- | --- | --- |
| 20261222000100 | 20261223014936 | portfolio |
| 20261223000100 | 20261223014952 | live_repository |
| 20261224000100 | 20261223014958 | two_administrators |

The connector assigned hosted timestamps. Do not replay the migration files against this project. Reconcile migration history before a future CLI push. No history was rewritten here.

## Source integrity and local checks

The SQLite source and backup both passed integrity checks at revision 2. Preflight backup `.cms/migration-1798026052792/` has the original inventory. Recovery copy `.cms/migration-1798027372997/` includes 44 prepared files checked against that SHA-256 inventory. Keep both directories private, including the account and session state inside the database.

| Inventory | Actual SQLite | Hosted import this run |
| --- | ---: | ---: |
| Logical published records | 91 | 0 |
| Media assets | 44 | 44 Storage objects, 0 catalog rows |
| Projects | 10 | 0 |
| Work experiences | 9 | 0 |

The migration dry run produced 44 SHA-256 inventory entries with zero validation problems and preserved the original SQLite database. The isolated integration rehearsal imported 91 logical records and 44 objects and verified a repeat upload count of zero. Auth, transport and object bytes were simulated locally for that rehearsal.

ESLint, TypeScript, 28 unit tests, the staging-configured local Next.js production build and the PostgreSQL fixture suite passed. The fixture suite now runs the same project link publishing and cleanup routine as the operator script. The SQLite Playwright test covered all, some and no link buttons at mobile, tablet and desktop widths. Local tests do not establish hosted sign-in.

The first local configuration had a secret in a public variable. This was removed before building. The current public variables contain the correct project URL and publishable key. The original value was absent from the checked browser, application output and public files, and the local environment file was ignored. This check cannot establish that the original key was never used elsewhere. Rotate that key through the project owner if it may have been exposed. Do not store a secret key in the portfolio environment.

## Resume staging

1. The owner disabled public signup. Check the [Auth URL configuration](https://supabase.com/dashboard/project/ytrsbbuezftkjtgsyokp/auth/url-configuration) for `http://127.0.0.1:3000` with the exact redirect `http://127.0.0.1:3000/auth/callback`.
2. The two verified accounts are already bound. Do not recreate them or reuse local SQLite credentials. If an owner cannot sign in, review the existing user in [Auth Users](https://supabase.com/dashboard/project/ytrsbbuezftkjtgsyokp/auth/users). Keep all credentials private.
3. For each administrator test login and recovery from separate browser profiles. The [default Supabase SMTP service](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients to team addresses. Configure authorized SMTP for other addresses. Open the recovery link in the requesting browser, verify the callback and finish the reset privately.
4. All hosted writes are paused. The temporary local operator route was removed. Review both [SQL diffs and rehearsal results](supabase/review/README.md). After approval, verify the project, backup, checksums, users, grants and revision. Apply only the import writer first in one transaction. Run the import separately with a verified administrator.

```powershell
.\scripts\verify-staging.ps1 -Email nyambik132@gmail.com -Import

```

The script pins the staging target and refuses public signup, unexpected source counts and mismatched content. The import compares object checksums and never overwrites a conflict. The temporary publishing flag has been retired. Rehearse project edits with `npm run test:writers` in isolation.

5. Verify the import and freeze edits at revision 1. Only with approval install the reviewed normal writer in a separate transaction. Recheck counts, files, audit attribution, sign-out, access controls, all 12 public URLs and contact links. Use isolated transactions for synthetic content.

## Future Vercel setup

No deployment is authorized. After approval use the repository root, Next.js defaults, Node 22.x, `npm ci`, `npm run build` and default output. Scope `CONTENT_BACKEND=supabase`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` separately to each environment. Use staging only for Preview with `AUTH_PREVIEW_ORIGIN` set to its exact HTTPS alias and the matching recovery redirect approved in staging. Leave `SITE_URL` unset for Preview. Production needs its own project and `SITE_URL=https://karina-wahyu-portfolio.vercel.app`. Do not copy CLI tokens, database passwords or service keys into Vercel. Leave contact delivery disabled. See [environment settings and rollback](SUPABASE.md#vercel-configuration).
