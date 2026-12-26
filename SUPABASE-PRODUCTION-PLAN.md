# Separate production Supabase plan

**Status** — Prepared for review. No production project has been created or modified. The staging project and existing live portfolio remain unchanged.

## Configuration boundary

Create a new, separately approved Supabase project in the intended organization and region. Record its project reference and HTTPS origin in the private release record. Stop if either matches staging (`ytrsbbuezftkjtgsyokp`) or an existing live project. Use a unique database password stored privately. Do not copy Auth password hashes or service credentials.

Set Vercel Production variables separately from Preview.

| Variable | Production value |
| --- | --- |
| `CONTENT_BACKEND` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | Approved new production project HTTPS origin |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | New project's publishable key |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Unset unless using a legacy anon key instead |
| `SITE_URL` | Approved final HTTPS canonical origin, with no path |
| `AUTH_PREVIEW_ORIGIN` | Unset |
| `CONTACT_TO` | `karinawys24@gmail.com` |
| `PORTFOLIO_PREVIEW`, `TRUST_REAL_IP` | `0` |
| `CONTACT_PROVIDER`, `CONTACT_FROM`, `RESEND_API_KEY`, `CMS_INSTANCE`, `CMS_MIGRATION_EMAIL` | Unset |

Never put database passwords, service-role keys, management tokens or administrator passwords in application variables. Keep automatic Vercel system variables enabled.

## Bootstrap and review gates

1. In the new project's Auth settings, disable public sign-ups, anonymous sign-in and unused providers. Require email confirmation, configure authorized SMTP and password security, and register only the approved production `/auth/callback` URL. Provision the two owners privately through Auth. Obtain their verified UUIDs and bind them with the guarded [owner provisioning SQL](supabase/provision-admins.sql). Check both bindings and equal permissions.
2. Back up the local SQLite source and media with `npm run cms:migrate -- --dry-run`. Keep the resulting `.cms/migration-*/` directories private. Verify 91 logical records, 44 files, ten projects and nine work experiences against the inventory. Do not use the staging database as a substitute for the source backup.
3. Inspect migration history, existing tables, buckets, Auth users and Storage. Stop on unexpected state. Rehearse the three [base migrations](supabase/migrations) and the production bootstrap on an isolated database before applying to the empty approved project. Check RLS, grants, private buckets and the wrapper's fixed search path. The base migration contains a legacy writer; keep the project inaccessible to editors until the guarded replacement is installed.
4. The checked-in [initial import writer](supabase/review/staging-initial-import-only.sql) and [normal writer](supabase/review/staging-normal-writer.sql) are **staging-specific**. Do not execute them on production. Prepare separately reviewed production copies with the actual target preflight, fresh inventory fingerprint, revision and function-definition guards. Confirm their bodies and permissions match the reviewed writers. Generate and review rollback guards and hashes. Rehearse first import, replay, drafts, publishing, archiving, reorder, authorization and concurrent saves on an isolated database.
5. The production bootstrap also needs a reviewed media-only upload and verification step before installing the inventory-bound initial writer. Upload the 44 approved files with no overwrite, compare downloaded SHA-256 hashes and record the actual object IDs, paths and sizes. Stop on a collision. The current general importer combines uploads with commit; do not run it blindly against an unprepared production project. Prepare and test the separate operator workflow before proceeding.
6. With separate approval, install the initial-only writer in one transaction, import with a real verified administrator, and compare normalized content and all media references. Install the normal writer only after verifying the import. Confirm the 91/44/10/9 counts, audit attribution, contact address, private asset restrictions, and both independent logins. Use reversible edits for publication checks.
7. Verify the isolated production candidate and its metadata before any live-domain or traffic change. Obtain explicit deployment approval. Configure the canonical domain and indexing only after content review. Retain the prior site and backups until a separate cutover is approved.

## Recovery

Take a database backup and independent Storage inventory/backup before writes and after import. Confirm the platform backup retention and restore procedure with the project owner. A failed writer transaction rolls back its database changes; uploaded objects remain and must not be deleted automatically. Stop writes on any discrepancy. Use reviewed guarded function-only rollback before import when applicable. After a committed import or edit, reconcile specific records against the backup under separate approval. Never reset the revision, truncate tables, delete Storage objects, or replay staging SQL to recover.

## Open release blockers

The production project reference, canonical origin, Auth mail configuration, production-specific bootstrap SQL and media-only operator workflow require approval and verification. No production credentials or configuration have been supplied. The staging Preview origin and its Auth callback also remain pending. See [deployment gates](DEPLOYMENT.md).
