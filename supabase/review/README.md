# Staging SQL review

**Paused for review.** None of these files are in the migration queue. The approved target is [karina-portfolio-staging](https://supabase.com/dashboard/project/ytrsbbuezftkjtgsyokp) only. The connector must explicitly target `ytrsbbuezftkjtgsyokp`. No linked CLI push is planned.

## Approval packet

Review each full SQL file alongside its unified diff. The diffs were checked by reconstructing the proposed text. The first baseline is the saved function definition in the rollback file. The second comparison includes the change of one-time installation checks. The preflight blocks are executed at installation only. The diffs are review material only.

| Order | Exact SQL | Changes | SHA-256 of SQL |
| --- | --- | --- | --- |
| 1 | [Initial writer](staging-initial-import-only.sql) | [Recorded writer to import only](01-initial.diff) | `2d4697892b3819e5a1fd4ccb59d0b2e36bb2bc0151e937f5aeffbe6f3ec4015f` |
| 2 | [Normal writer](staging-normal-writer.sql) | [Import only to scoped edits](02-normal.diff) | `96f72e7f515a17c899c685fcb9ac81c8c6ea40b4c4d3e0b43385ba3ed66cc52a` |

After approval, check the project reference through the management connection, verify both bindings and grants, compare the recorded writer, confirm revision zero and empty tables, and verify the backup and all 44 objects. Stop on drift. Use a separate atomic migration transaction per file. Do not apply the two together. Between them, call the authenticated staging importer once with the verified SQLite source, require zero uploads and independently compare the full readback, Storage digests, contact and audit event. A mismatch stops the handoff. Keep both administrators out of the editor until verification ends.

## Final targeted change

[Diff from the last reviewed normal writer](normal-targeted.diff) against SHA-256 `59c19b53bdd5f2d3762a4d90b0cbdb6c01c7485f417d12c22ecd34ab9281bb4c`. The import-only writer and its pre-import rollback are unchanged.

The updated Next.js route passes the validated CMS command to the Supabase adapter. It builds a temporary `intent` with the target ID, module, action, requested position and expected child keys from the editor model. This field is neither persisted nor used for authentication. An old client without an intent cannot make a normal content edit. Keep the matching application and database changes together. The authenticated wrapper and its audit transaction are unchanged.

- A draft command must retain a draft. It also preserves the published parent and children apart from the shared modification timestamp. A publish command must produce a published version with no draft. Archive must retain the working copy and its children in the archived version. It retires live redirects.
- The intended child keys are checked independently of the transmitted row arrays. A missing section or gallery item fails even alongside a parent edit. Deliberate changes in the editor update the expected keys. The server still trusts an authorized administrator to choose the intended content.
- The database replays the requested insertion in each applicable working and public list, using the prior inventory order to resolve ties. It verifies each position, including private work positions. Skills and tools are one logical module. Media changes cannot shift content. A pure move does not require a text or timestamp change.

## Local evidence

Reproduce with `npm run test:writers -- --browser` after a Supabase-mode production build. The isolated test requires the existing private export, PostgreSQL utilities and Chromium. It uses a fresh random loopback PostgreSQL cluster, synthetic Auth UUIDs, SDK endpoints on loopback and the 44 prepared files. Local PostgreSQL 18.6 reproduced the saved writer fingerprint. The literal staging guard refused the different Storage IDs. The successful rehearsal substituted the local inventory fingerprint in the import and rollback scripts and adjusted the dependent writer-body marker in rollback and normal installation. No other SQL differences are needed. The local fixture does not reproduce hosted PostgREST, Auth delivery or platform extensions.

| Local check | Evidence |
| --- | --- |
| Import and replay | SQLite integrity and backup digest, 91 normalized entries, 44 matching SHA-256 digests, 43 publicly referenced objects, 10 projects, 58 sections, 20 gallery links and 9 work experiences. Failed and partial batches leave no changes. The staging SDK path rejects missing or mismatched bytes, uploads zero objects and skips identical replay. A second import RPC is refused. |
| Permissions | Anonymous and unapproved identities denied. Neither client role can invoke the private routine. Both approved identities exercise the same wrapper, upload and edit local asset metadata, draft, publish, archive and republish with distinct actor IDs. |
| Modules | Profile, About, expertise, skills and tools, projects, work experience, education, organizations, committees, certifications, publications, contact and settings each passed draft and publish readback. Additional cases cover a skills category transfer and project creation, gallery order and archival. |
| Draft and child preservation | A draft move preserved the published copy. Another project was saved with the draft present. An omitted draft, an edited live row during drafting, a missing section or gallery row, a partial publish and a damaged archive were rejected with unchanged readback. An intentional gallery removal, publish and archive of the pending working copy succeeded. |
| Ordering | A pure move from position 1 to 5 and back worked with the original timestamp. Forged sibling swaps, gaps, cross-module positions, a wrong target module and a position change during media editing failed. |
| Rollback | A wrong normal function marker failed. At revision 1 the guarded rollback restored the previous definition and preserved the graph. Reinstallation succeeded and a later rollback was denied at revision 13. |
| Isolation | The original project row addresses stay unchanged for the other eight projects. Original values and media match after tests. A second connection waits on the revision lock, then receives SQLSTATE 40001. Only the winner adds an audit entry. |
| Links | Both roles saved four, two and zero optional links. Draft links stayed private. All ten source projects have blank links. No invented URLs are part of the import. |

## Withdrawn version, do not apply

[Exact SQL submitted for approval](declined-scope-cms-revision-writes.sql). The request was declined. The migration would have replaced the writer function. The two unqualified deletion strings in the search pattern are text from the old function. The generated replacement body would have performed the following operations on later calls.

| Operation | Effect |
| --- | --- |
| Delete media usage by previous asset ID | Clears every usage row for catalog assets in the prior snapshot. |
| Delete content by prior ID and status | Can clear the whole previous graph, including unchanged rows. Parent removal may cascade to gallery references, project sections, redirects, hero settings and organization roles. |
| Delete media catalog rows by prior ID | Clears metadata for all previously cataloged assets. The original references and metadata would be rebuilt in the same transaction. Storage object bytes are separate. |
| Update version | Replaces private ordering and mapping information and increments the locked singleton revision if it still matches the caller's expected revision. |

Those sets were empty at revision 0. The predicates still reach every prior record on later saves. This is why the broader proposal is withdrawn.

## Proposed initial import only

[Full proposed SQL](staging-initial-import-only.sql). This changes the implementation of the existing private writer. Its public authenticated wrapper, audit logic, owner, execute permissions, RLS and storage policies are unchanged. There is no runtime rewriting of function text in this proposal.

1. Before replacing the function, compare the current function definition, revision and fingerprint of the staging objects. The inventory fingerprint includes object UUIDs, bucket IDs, paths and sizes. It detects drift and supplements explicit target selection. It is not an authorization credential.
2. Installing the SQL changes the function definition only. Importing requires a separate verified administrator request. Recheck all source and destination checksums first. Stop on any difference. Run no concurrent editing or object replacement.
3. Only the initial import flag and expected revision zero are accepted. The writer locks the single version row, media usage table and 20 CMS tables. It aborts on occupied tables, incorrect counts, nonpublished states, incorrect contact or invalid media references. It reads Storage metadata without changing it.
4. Inserts add content, media metadata and usage records only to empty tables. The existing public wrapper appends an audit entry. The sole data update sets revision 1 and the imported private mapping on the singleton at revision 0. The earlier locking read does not change values. No table-clearing statement or object deletion is present.
5. **Normal saves are blocked** under this proposal. It is an import-only interim repair. Review a separate edit path before attempting any project publication or admin edit. Do not use the combined publish test. No new code is running on staging.

## Proposed normal writer

Installation requires revision 1, the previous writer marker, the authenticated wrapper and grants, one import audit row and expected counts. The installation replaces the private routine and revokes client execute access. No installation statement modifies portfolio records. No proposed script drops or truncates anything or writes to Storage, Auth, admin bindings or SQLite.

The existing public `SECURITY DEFINER` wrapper verifies the caller against the server-side, confirmed Auth identity and enabled UUID binding. It locks the singleton and writes the actor UUID, bound address and computed changes in the same transaction. The import routine retains its original definer context and restricted grants. The normal private routine switches to `SECURITY INVOKER` under the wrapper owner. All three use a fixed empty search path and schema-qualified relations. Dynamic table names come from the database allowlist and column names from the catalog. A failure rolls back the record changes, revision and audit together.

| Mutation during a later normal save | Restriction |
| --- | --- |
| Retire a version or child, line 301 | Only a row owned by the sole changed parent whose exact ID and status are absent from the proposed rows for that table. Children go first. Publishing retires the old draft. Archiving retains an archived version. Missing parents and implicit unpublishing fail. |
| Upsert, line 321 | Only changed or new normalized rows enter the insert. Updates require a matching ID and status, or media ID, and differing values. An explicit move may shift sibling positions in the same editor. Generated columns are skipped. Existing asset paths and bytes are immutable. |
| Remove a usage link, line 344 | Only an asset and status previously referenced by the edited record with no surviving reference. This affects the usage index only. Shared references remain. New references use conflict-ignore inserts. |
| Update version, line 359 | Only the locked singleton at the expected revision. The private ordering and mapping snapshot is replaced and revision advances by one. |

The adapter still transmits the full snapshot. Saves serialize globally, so a stale editor must reload even when another record changed. Hard deletion of a final parent, asset removal, and edits spanning multiple owners are intentionally blocked. This includes bulk media replacement and some metadata changes that also rewrite published employer labels. Use archive or upload and assign one record at a time. Do not run the former temporary publish-and-remove workflow on staging.

## Backup and rollback

- The private directory `.cms/migration-1798027372997/` contains the SQLite backup, the exact mapped batches, content export, inventory and 44 prepared files. The prepared byte digests match the original inventory. Keep all backups out of Git. There is no separate hosted point-in-time recovery guarantee.
- Use one transaction for installation. A failed installation rolls back the function replacement. The RPC import is a separate transaction. Any failure there rolls back inserts, the version update and the audit entry. Existing Storage objects remain independent.
- If the new definition is installed and the import has not committed, [the guarded rollback](restore-staging-writer-before-import.sql) checks revision zero, inventory and the proposed writer body before restoring the saved function definition. It contains the prior functionâ€™s original broad statements as part of its definition. It does not invoke them. Never run that function to undo an import.
- [Guarded rollback after normal installation](restore-import-after-normal.sql) restores only the locked import function. SHA-256 `4c91c046840c4b5c4c6041ac57cdf0063827e269467408ea578ba6d73c97cf91`. It requires revision 1, one audit entry, the original staging inventory, restricted execution and the exact normal body marker `9881abb3f4e4970fcd5aed8134fd7368`. A changed function or later commit blocks rollback. A restored import function cannot import again at revision 1.
- After a successful import, stop writes and snapshot the new revision before any correction. The rollback guard intentionally refuses to rewind committed data. Reconcile by ID against the verified backup under separate review. No deletion, truncation, resetting of revision or automatic overwrite is authorized.
