# Disease Tracker on PostgreSQL

The globe has two local data modes. `npm run dev` uses files. `npm run dev:db` starts Vite with a read-only map API backed by PostgreSQL. Both use the same selectors in [build-snapshots.js](../scripts/snapshots/build-snapshots.js). Production uses files by default, or the hosted API when explicitly enabled.

## Local workflow

Run shell commands from the project root. If the terminal shows `disease_tracker=#`, use `\q` to leave psql first.

1. Start PostgreSQL if stopped with `brew services run postgresql@17`. To disable a previous automatic startup, use `brew services stop postgresql@17` first.
2. On a fresh Mac, install dependencies with `npm ci` and create the database once with `createdb disease_tracker`.
3. Run `npm run db:sync` to apply new migrations and load the prepared surveillance data.
4. Run `npm run dev:db` and open the printed local URL. Try `/api/maps/dengue.json` and `/api/diseases` on that same server.
5. Stop Vite with Control-C. Stop the shared PostgreSQL server with `brew services stop postgresql@17` when no projects need it.

The server uses 127.0.0.1 port 5432 and your local account by default. To use another database, set DATABASE_URL in the server shell. Keep credentials out of frontend variables and source control.

## Neon development

After linking the intended Neon project, run `neon env pull --service postgres --file .env.local`. The file is ignored by Git. Keep both connection strings private. Test migrations on a development branch before syncing production; check which branch is linked before running any cloud commands.

- `npm run test:db:neon` runs the database integration test in an isolated temporary schema using the direct connection.
- `npm run db:sync:neon` applies migrations and imports snapshots into the linked cloud database using the direct connection.
- `npm run dev:neon` uses the pooled development `tracker_api` connection for the local read API. The launcher omits `DATABASE_URL_UNPOOLED` from the Vite child environment. Both URLs remain in the same local file, so trusted local processes can still read them. Keep the direct owner connection for administrative commands.

The ordinary local commands still target local PostgreSQL by default; both sync paths use the baseline guard described below. These explicit cloud commands reject missing or non-Neon connection strings instead of silently using local PostgreSQL.

## Hosted map API (Vercel)

`api/maps.js` is a Vercel Node.js function that shares the local API's snapshot query and validation. It accepts `GET /api/maps?path=dengue.json` and the other published snapshot names, including `mexico/2026-12-12.json`. Other methods return 405; an invalid path returns 400, a missing snapshot 404, and a database failure 503. Responses do not expose credentials or SQL errors.

The function requires a server-only, pooled `DATABASE_URL`. Before deploying, provision a dedicated read-only database role with access to `map_snapshots`, and configure separate production and preview credentials through Vercel. Never use `VITE_DATABASE_URL` or commit a connection string. The local Vite endpoint (`/api/maps/dengue.json`) remains unchanged. Run `npm run test:api` to exercise the request/response contract without accessing PostgreSQL.

To enable the hosted API in a production build, set the public build variable `VITE_MAP_API` to `true` in the same Vercel environment as its server-only `DATABASE_URL`. Redeploy for the build flag to take effect. Without the flag, static loading is preserved; with the flag, API errors are surfaced rather than silently showing potentially stale static data. Keep the preview flag disabled until preview-specific database credentials are ready.

After deployment, verify `/api/maps?path=dengue.json` and `/api/maps?path=influenza.json` return JSON, then use the browser Network panel to confirm the globe requests both endpoints and their detail snapshots. Published weeks are resolved from the catalog and period index served by the API, not restricted to weeks available at build time. The map API checks the stored catalog and exact indexed date before reading the target snapshot. No schema migration is needed; a catalog-bearing database is required.

## Disease catalog endpoint

`GET /api/diseases` returns the generated disease catalog from `map_snapshots` in both local and hosted database modes. It uses the same read-only database permissions as the map API; no new table or migration is needed. The static mode reads the equivalent generated JSON. The endpoint accepts only GET with no extra path or query parameters. Missing catalog data returns 404 and search displays a retry state; an invalid catalog or database failure returns 503.

**Deployment order:** run the validated snapshot sync on the intended database before deploying the new frontend/API. First verify on the Neon development branch (`npm run db:sync:neon`, then `npm run dev:neon`); only after verification repeat the approved production sync and deploy. Check `/api/diseases` returns the catalog containing influenza and dengue. The previously deployed frontend can continue reading its map snapshots during the sync.

### Verify published responses

After synchronization, run the live endpoint parity check against the intended server. The script reads all generated catalog, map and detail resources, verifies their response status and contents, and confirms arbitrary snapshot paths and unindexed period dates are rejected. It makes only GET requests and does not need a database connection string.

```sh
# While the local database-backed Vite server is running:
npm run verify:api -- http://localhost:5173 local
# After a hosted deployment (run from the matching snapshot build):
npm run verify:api -- https://disease-outbreak-nu.vercel.app hosted
```

## Explore in psql

Connect with `psql -d disease_tracker`. List tables with `\dt`, views with `\dv`, and inspect a table with `\d series`.

```sql
SELECT disease_id, count(*) AS measurements
FROM observations
GROUP BY disease_id;

SELECT location_name, period_start, period_end, value, status
FROM observations
WHERE dataset_id = 'cdc-arbonet-dengue'
  AND location_id IN ('US-TX', 'country:USA')
ORDER BY period_end DESC, location_id;
```

## How the tables fit together

```mermaid
flowchart TD
  D["Diseases"] --> A["Datasets"]
  S["Sources"] --> A
  A --> M["Dataset metrics"]
  K["Metrics"] --> M
  M --> X["Series"]
  L["Locations"] --> X
  F["Definitions"] --> X
  A --> R["Ingestion runs"]
  X --> O["Observation revisions"]
  R --> O
```

Each arrow goes from a parent to its children. A disease can appear in many locations and each location can report multiple diseases. A series ties a location to a dataset, metric, definition and reporting dimensions. For example, Texas has separate series for influenza positivity and dengue case counts. Full state codes can be shared across datasets. Partial coverage such as New York excluding NYC retains a separate ID.

One series can have many periods. An ingestion run identifies which snapshot supplied each revision. The observations view selects the last locally imported revision for each series and full reporting period. This may include historical or missing records. Check status before interpreting a value. A reported zero and a missing NULL have different meanings.

## Refresh and verification

After preparing new source files, run `npm run prepare:maps` for static files and `npm run db:sync` for PostgreSQL. Reload the browser to clear its resource cache. Imports validate entire bundles and use one transaction. Replaying a run with different content requires a new run ID. Add future numbered SQL files under migrations instead of editing applied migrations.

The map_snapshots table stores precomputed responses for compact maps and deferred details. The API reads these responses directly. Editing a revision by hand will not recompute the map. Only prepared observations are imported, so earlier raw records excluded by source preparation are outside this history. Refreshes are manual.

Run `npm run test:db` with permission to create a temporary schema. The test checks the migrations, repeated imports, snapshot parity, rollback and synthetic corrections in isolation, then removes its own schema.

## Private PHAC ingestion archive (Phase 8.4)

This pilot accepts **private local review releases only**. It does not update the application's public snapshots, publish new PHAC counts, or change the production API role. The original four CSVs remain in the ignored local staged archive; new accepted releases additionally retain exact bytes (base64) in a private local database archive. No real staged PHAC files may be uploaded to Neon or CI until the owner reviews storage and redistribution scope.

### Initialize and use a separate local role

Start local PostgreSQL, and ensure the existing published local database is already at the current 110-resource release. Prepare the staged candidate with `npm run prepare:staged-phac-measles` if not already present. Initialization is a one-time owner operation. Use your local database owner URL (replace the username with your own):

```sh
PHAC_INGESTION_DATABASE_URL="postgres://$(whoami)@127.0.0.1:5432/disease_tracker" npm run db:init:phac-ingestion
```

Expected first initialization: `status: "initialized"`, 13 baseline regional observations, 110 archived snapshots. Repeating initialization returns `already_initialized`. An out-of-date public baseline is rejected instead of being silently corrected. If initialization stops with a baseline mismatch, inspect the actual local resource set before approving any sync:

```sh
PHAC_INGESTION_DATABASE_URL="postgres://$(whoami)@127.0.0.1:5432/disease_tracker" npm run db:inspect:phac-ingestion
```

This read-only diagnostic reports counts, actual and expected resource-set digests, missing/extra/changed resource paths and an exact match to a reproducible earlier release if available. A null matching release means manual review is required; do not use the current digest as automatic sync approval. No raw data, credentials, migrations or writes are involved.

As the local database owner, open `psql -h 127.0.0.1 -p 5432 -U "$(whoami)" -d disease_tracker` and create a separate writer (once; do not reuse the API role). Use the interactive password command if your local setup requires password authentication. Do not grant a production role membership, schema ownership, DDL, DELETE or public-table writes.

```sql
CREATE ROLE phac_ingestion_writer LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT CONNECT ON DATABASE disease_tracker TO phac_ingestion_writer;
GRANT USAGE ON SCHEMA public, phac_ingestion_dev TO phac_ingestion_writer;
GRANT SELECT ON public.map_snapshots TO phac_ingestion_writer;
GRANT SELECT ON ALL TABLES IN SCHEMA phac_ingestion_dev TO phac_ingestion_writer;
GRANT INSERT ON phac_ingestion_dev.sources, phac_ingestion_dev.datasets,
  phac_ingestion_dev.dataset_metrics, phac_ingestion_dev.locations,
  phac_ingestion_dev.definitions, phac_ingestion_dev.series,
  phac_ingestion_dev.ingestion_runs, phac_ingestion_dev.observation_revisions,
  phac_ingestion_dev.archived_payloads, phac_ingestion_dev.accepted_releases
  TO phac_ingestion_writer;
GRANT UPDATE ON phac_ingestion_dev.sources, phac_ingestion_dev.datasets,
  phac_ingestion_dev.locations TO phac_ingestion_writer;
```

Set the dedicated `PHAC_INGESTION_DATABASE_URL` privately (for example, export it from an ignored local env file or use the appropriate local password mechanism). It must point to loopback, with no connection URL options. The ingestion CLI never reads the ordinary `DATABASE_URL` as a fallback.

```sh
export PHAC_INGESTION_DATABASE_URL="postgres://phac_ingestion_writer@127.0.0.1:5432/disease_tracker"
npm run db:sync:phac-ingestion -- <validated-candidate-id>
```

Replace the ID with the exact ID printed by Phase 8.3 preparation. With the currently pinned release, expect `status: "unchanged"`, `inserted: 0`, `snapshots: 110`; the initial archived public baseline already represents those source bytes. A later valid source release returns `accepted_private` and 13 new revision rows. Replaying it returns `unchanged` without new writes. A previous source update, a same-marker different release, a regression of the reporting cutoff, an archive-anchor mismatch, or changed public DB resources stops the transaction. Do not clear the archive to bypass any of these checks.

Verify the writer's effective privileges as owner (including any existing grants):

```sql
SELECT has_table_privilege('phac_ingestion_writer', 'public.map_snapshots', 'SELECT') AS can_read_baseline,
       has_table_privilege('phac_ingestion_writer', 'public.map_snapshots', 'INSERT,UPDATE,DELETE') AS can_write_public,
       has_table_privilege('phac_ingestion_writer', 'phac_ingestion_dev.accepted_releases', 'INSERT') AS can_append_archive,
       has_table_privilege('phac_ingestion_writer', 'phac_ingestion_dev.accepted_releases', 'UPDATE,DELETE') AS can_rewrite_archive;
SELECT id, source_update, data_as_of, accepted_at
FROM phac_ingestion_dev.accepted_releases ORDER BY source_update DESC;
```

Expected privilege results: true, false, true, false. Also verify the actual read-only API role has no USAGE on `phac_ingestion_dev` and no SELECT on its tables. If an existing public or inherited grant gives more access than expected, stop and review with the owner.

### Baseline guard for ordinary published sync

`npm run db:sync` and the explicit Neon sync wrapper now reject a changed, nonempty published snapshot set by default. For an intentional owner-approved release, independently verify the target database and current release digest reported by the guard, then pass `EXPECTED_BASELINE_DIGEST` for that exact reviewed baseline in the command environment. Do not automatically retry with the error's digest. A concurrent change invalidates the approval; the shared advisory transaction lock protects cooperating importers. Empty databases can still be initialized and identical snapshots replayed. Private candidates are rejected even with an expected baseline. No new production synchronization is approved in this phase.

### Archive and recovery

The archive records one immutable accepted release per source content digest and source update. The initial entry holds the pinned public PHAC bundle and all 110 published payloads; original pinned source artifacts remain in their existing private local archive. Subsequent entries hold their full validated manifest, PHAC bundle and four exact source CSVs, with a complete path-to-payload digest map. Identical payloads are stored once. The shared observation revision tables retain each run and reporting period separately. No national WHO monthly or CDC YTD observation is imported into the private PHAC observation tables.

Back up `phac_ingestion_dev` using an owner-controlled local database backup (e.g. `pg_dump --schema=phac_ingestion_dev --format=custom --file=/path/to/private-backup.dump disease_tracker`); retain the ignored original pinned source archive separately. Store backups privately, outside Git and CI artifacts. Recovery is read-only via `recoverPhacRelease(db, id)` in `database/phac-ingestion.js`: it verifies each resource hash, the candidate manifest/bundle identity and archived source hashes, then returns the complete snapshot set and release metadata without relying on current tracked files. Review and restore into a separate private location, not public tables. Re-anchoring to a different public release or publishing a recovered candidate requires a later, explicitly reviewed procedure.

### Integration verification

Run `npm run test:db:ingestion` locally and `npm run test:db:ingestion:neon` only after verifying that `.env.local` points to Neon development. Both run two isolated-schema tests using synthetic new PHAC inputs and the existing published baseline. The tests require a development owner connection to create/drop their temporary schemas, not the restricted operational writer. They exercise transactional rejection, replay, revisions, recovery and baseline protection. Neither writes actual public tables or transfers new real PHAC artifacts. Also run `npm run test:db` for the existing importer regression suite, which is one integration test. No credentials or private files should appear in CI or logs.

### Phase 8.7 synthetic publication rehearsal

Run `npm run test:db:ingestion` against local PostgreSQL first. After both tests pass, confirm the direct owner URL in the ignored local configuration targets Neon development and run `npm run test:db:ingestion:neon`. Expect two passes per run. Stop on failure before moving to the next environment.

The first test now projects recovered synthetic releases into its randomly named test schema after verifying isolation of the private archive. It checks the full 110-resource baseline, updates only the Measles map and details, skips identical replay and rejects a stale baseline. A constraint rejects the second correction write so the test can verify rollback of the first. It then retries the correction and restores both the prior release and original baseline while retaining three releases and 39 observation revisions until test cleanup.

This exercise covers snapshot transactions only. The helper lives inside the test suite. The public importer still rejects private candidates. A production publisher still needs an approved public projection, a restricted writer, durable release tracking and an approved source retention plan.

### Restricted preview publisher

The transaction logic now lives in `database/phac-preview-publication.js`. It accepts only randomly named test schemas and an expected resource-set digest. Updates are limited to the Measles map and detail payloads. The integration suite creates a temporary NOLOGIN role, switches to it inside transactions, grants only snapshot reads, payload updates and journal inserts, and uses row-level security to limit updates to the two paths. The role and schemas are removed in test cleanup. Both local and Neon development tests therefore need an owner connection that can create roles and schemas. No permanent writer login or password is created.

The publisher verifies the complete snapshot set after changes and appends a publication event in the same transaction. Identical replays have no updates or new events. The tests cover two simultaneous requests, a failed detail update, a failed journal insert, unrelated resource tampering, restricted writes and restoration. Only synthetic revisions are used. The temporary journal is a rehearsal of durable release tracking, not the production release history. All real PHAC candidates still remain private. A public projection with approved reuse, permanent restricted writer configuration and retention policy is needed before enabling live ingestion.

### Reviewed public projection

The new `scripts/snapshots/build-reviewed-phac-projection.js` builder prepares a new selected release in memory. It rechecks the exact four source file digests and reporting metadata, rebuilds the validated candidate, and requires an explicit matching review record with these fields: `decision` equal to `approve_selected_noncommercial_release`, `scope` equal to `phac-regional-ytd-aggregates-only`, the exact `candidateId`, `sourceDigest` and an ISO calendar date `reviewedOn`. The record is an input from the operator, not independent authorization or proof of licensing. The production pinned builder is unchanged.

The result contains only the selected aggregate bundle, the 110-resource snapshot set and a digest-bound release manifest. It preserves source record locators, original geographic count text, source artifact hashes, provisional status, reporting periods and separate revision identities. The geographic detail fields are limited to jurisdiction code, name and reported YTD count. The original files, visitor totals and weekly supporting rows remain private; no real staged release is transferred or written by this builder.

Run `npm run test:reviewed-phac-projection` (four tests). The existing ingestion integration suite additionally exercises a synthetic reviewed projection under the restricted preview writer and restores the baseline. Run `npm run test:db:ingestion` locally followed by `npm run test:db:ingestion:neon` against the direct Neon development connection (two tests per run). No persistent user or production data is changed. The public projection has no live publication command yet. Real unattended publication requires the approved durable source archive and release state, a permanent restricted publisher, and tested handling of a newer baseline and year rollover.

### Private Neon development archive and reviewed release history

The owner chose a private Neon archive for scheduled PHAC ingestion. The four pinned CSVs total 5,432 bytes before encoding. For each newly accepted source release, the existing archive stores the original bytes, manifest, private bundle, revisions and changed payloads. Initialization stores the pinned hashes and selected data. The separate backfill below adds the four pinned originals. Keep a private local backup. Never include raw files in Git, public snapshots, workflow logs or CI artifacts.

The development bootstrap initializes two private schemas. The archive uses `phac_ingestion_dev`. The separate `phac_publication_dev` schema stores each reviewed bundle, manifest and Measles map and detail pair in one append-only row linked to its predecessor. A view uses the most recent reviewed pair and shares the other 108 payloads with the archived baseline. Private acceptance and selection are independent. A failed selection leaves the last reviewed release available. The API continues to use `public.map_snapshots`.

Run `npm run test:db:publication` against local PostgreSQL first. After it passes, verify the direct owner connection in the ignored local configuration points to development and run `npm run test:db:publication:neon`. Expect two passing integration tests per run. Temporary schemas and NOLOGIN roles exercise synthetic retrieval, acceptance, restricted access, overlapping replay, a rejected correction, recovery and baseline isolation. CI uses its disposable PostgreSQL service. Both Neon PHAC integration test launchers and the bootstrap pin the direct development hostname and owner role by digest. Review the pin if the endpoint changes.

If a publication integration test stops with `CONNECTION_CLOSED`, keep the result failed. The test emits a read-only connection preflight, fixed stage labels and generated test schema/role names, followed by `Cleanup: confirmed` only if all cleanup statements complete. A failure before that message leaves cleanup unverified; review only those exact disposable objects as owner before further changes. Do not reset credentials, grant extra permissions, retry individual writes automatically or remove arbitrary test-prefixed objects. If the connection recovers, retry only the failed suite once and retain its stage diagnostics if it fails again.

After the development tests pass, the owner can initialize persistent development state with `npm run db:init:phac-development -- <direct-development-hostname>`. Supply the hostname alone from the development console. Never paste a connection string as an argument. Initialization reads the tracked baseline and requires a matching public resource set. Archive initialization, ledger initialization and role grants are separate transactions. On failure, inspect the completed stages before retrying. The command creates two NOLOGIN roles without passwords. The ingestion writer can append private evidence and update registry metadata. The publication writer can read accepted candidate identifiers and release metadata, read the selected snapshots and append reviewed releases. It has no grant to read raw files. Direct inserts depend on a trusted publisher using the reviewed builder. This is a development rehearsal only.

Expect `initialized` or `already_initialized`, 110 snapshots, `writers: "no_login"` and `publicPublicationPerformed: false`. Verify the API has no access to either private schema. No live source upload, writer login, automated publication or workflow credential is configured by initialization. The existing loopback ingestion commands retain their local-only restriction.

After initialization, run [verify-phac-development.sql](verify-phac-development.sql) as the development owner. This read-only check expects three rows with every check true. It checks role attributes and memberships, public snapshot access, private schema access, raw file visibility, append permissions and protection against history rewrites. Stop on false, null or an error and review the named check before provisioning credentials. The expected login flags apply before enabling any operational logins.

### Backfill the four pinned PHAC originals

Run `npm run test:db:publication` locally and then `npm run test:db:publication:neon` on development. Both suites now include a synthetic backfill with invalid bytes, mismatched provenance, concurrent requests, replay without row updates, recovery and refusal to replace partial records.

After both pass, use Terminal in the repository root and run `npm run db:backfill:phac-development -- <direct-development-hostname>`. Use only the hostname from the Neon development console. The command uses the pinned direct development owner connection, checks the 15 role results and reads only the four named CSVs from the ignored December 24 archive. It requires an exact match to the initial archived manifest, release identity, reporting dates and resource hashes.

This one-time owner operation fills only an empty `raw_files` object on the existing baseline. It reads back and decodes all four files inside the transaction and compares them byte-for-byte with the originals before commit. Expect `archived`, 4 verified files, 5,432 verified bytes and `publicPublicationPerformed: false`. An identical replay returns `unchanged`. A partial archive or mismatch stops the operation. Preserve the evidence for manual review. No role grants, observations, ledger entries or public resources change.

### Enable the dedicated development ingestion login

The owner confirmed the pinned original archive and initial permission audit. The first login setup attempt failed with SQLSTATE XX000 because [Neon does not accept client-generated password verifiers](https://neon.com/docs/manage/roles). The failed attempt may leave an ignored credential file; keep it private.

Run `npm run test:phac-development-credentials` (six tests for endpoint/role guards, the disposable password, management branch verification and role-specific reset response validation). Then run the setup using the installed, authenticated Neon CLI and the reviewed development identifiers:

```sh
npm run db:enable:phac-ingestion:neon -- <direct-development-hostname> <project-id> <development-branch-id>
```

Before writing, the setup verifies that the specified Neon management branch has the pinned direct read-write endpoint and acquires a local setup lock. It uses the development owner connection to check all 15 role checks and confirm the four pinned originals are present. It sets a disposable random password while the ingestion role remains NOLOGIN, commits, and uses Neon's supported password reset operation to rotate it. The final password never enters SQL, shell arguments or console output; only a disposable value for a disabled role appears in the initialization SQL. The reset waits for Neon to apply the password. After rechecking that the role is still disabled, setup atomically saves the final writer URL to the ignored `.env.phac-development` file with mode 0600, replacing the stale file from a failed setup if present, enables the login and audits the permissions again. The command then connects as the restricted writer and verifies the role, all 15 permission checks, 110 public snapshots and four archived files. The publication writer stays NOLOGIN. No grants are expanded.

If the CLI is not authenticated, sign in with `neon login` and retry only after checking the reported stage. Keep credential files private. If setup stops at or after save-and-enable, run the verification command below before deciding whether to retry. An already enabled role must not be reset by this command. Do not remove a setup lock without confirming no setup process is running.

Run `npm run db:check:phac-ingestion:neon` to verify the restricted login independently without the owner URL. Expect `verified`, role `phac_ingestion_writer`, 15 checks, 110 snapshots, four archived files and no public publication. The second setup attempt passed credential initialization and reached restricted-login verification, but returned SQLSTATE 42501. The audit now uses catalog object IDs rather than protected schema-qualified relation names, so the writer can inspect privileges without being granted access to the publication ledger. The publication integration test exercises the actual audit as a temporary restricted role. Do not rerun login setup or rotate the password after this error; use the read-only check with the saved credential. Errors report the SQLSTATE and fixed verification step without exception text. The audit accounts for both writer login states using transaction-local settings. The ingestion verifier reads the current publication login flag from the role catalog and retains the fixed permission checks. The standalone SQL audit defaults to the original NOLOGIN expectation. To audit the enabled role manually in SQL Editor, select the development branch and use the following transaction around the existing audit query: `BEGIN; SELECT set_config('phac.audit_ingestion_login', 'on', true);` followed by the contents of the audit file and then `COMMIT;`.

Run `npm run db:sync:phac-ingestion:neon -- <validated-candidate-id>` with an already prepared staged candidate. The command accepts only the dedicated writer URL, enforces the pinned development endpoint and TLS verification, and checks the candidate ID and every stored resource digest before using the existing archive transaction. A pinned-source replay returns `unchanged`, zero inserted observations and 110 snapshots. A new validated candidate can be privately accepted. No production, public snapshot or publication-ledger writes are allowed. Do not configure GitHub Actions credentials until the restricted login and replay have passed.

### Private development runner

See [manual GitHub Actions ingestion](../docs/development.md#manual-private-neon-development-ingestion) for the environment-scoped secret and main-only workflow. The runner uses `npm run db:ingest:phac-development:ci` with only the already configured restricted writer URL in its process environment. Unlike the manual sync command, it rebuilds the staged candidate in memory instead of requiring a saved local candidate ID. It never reads the owner connection. A fresh runner may assign a different retrieval timestamp to identical source bytes. Inside the existing archive transaction, same-digest replay with a different candidate ID compares the complete original bytes and durable manifest, reconstructs the prior candidate with the first accepted acquisition metadata, and verifies both candidate identities and snapshot digests. Only acquisition-time differences are allowed. An unrelated change or corrupt archive fails closed; no accepted row, payload or observation is rewritten on replay. One development connection is needed to compare the durable archive, even on unchanged bytes; no idle worker, additional database, or public write is required.

### Prepare the dedicated development publication login

The private ingestion writer and selected-release publication writer are separate roles. The publication writer can read accepted candidate metadata and selected release snapshots and append to the private reviewed-release ledger. It cannot read the original CSV archive or write public snapshots. Its append grant relies on the trusted reviewed projection builder; enabling its login alone does not publish anything. No grants are expanded by the setup.

Before enabling the login, run `npm run test:phac-development-credentials` (six tests) and `npm run test:db:publication` locally, followed by `npm run test:db:publication:neon` (two tests per database). Confirm the earlier `npm run test:db:ingestion:neon` result (two passes) if not already confirmed. Publish the code change to main and confirm hosted CI passes first: older ingestion code expects the publication role to be disabled.

After these checks and explicit owner approval, run the following command with the same reviewed development identifiers used for ingestion setup:

```sh
npm run db:enable:phac-publication:neon -- <direct-development-hostname> <project-id> <development-branch-id>
```

The owner connection checks that ingestion is enabled and publication is disabled, verifies all 15 permissions, the four archived files and the selected release's linkage and 110 resource digests. Setup uses the same verified Neon password rotation procedure and shared setup lock, but only for the publication role. It saves the final restricted URL in the separate ignored `.env.phac-publication-development` file (mode 0600). Keep it private; do not upload it to GitHub or Vercel. Setup refuses to reset an enabled role. If setup stops after saving the credential, verify the login before retrying.

Independently run `npm run db:check:phac-publication:neon` and `npm run db:check:phac-ingestion:neon`. Expect `verified`, the respective restricted role, 15 checks and 110 snapshots from each, with `publicPublicationPerformed: false`. The publisher additionally returns the verified selected release ID, accepted candidate ID and source dates; ingestion still verifies four archived files. Both verification commands are read-only. To run the standalone role audit after both logins are enabled, wrap the SQL file in a transaction and set both expectations before running it:

```sql
BEGIN;
SELECT set_config('phac.audit_ingestion_login', 'on', true),
       set_config('phac.audit_publication_login', 'on', true);
-- Paste the contents of database/verify-phac-development.sql here.
COMMIT;
```

The publication role is not connected to a scheduled workflow. The production database and read-only API role remain unchanged.

### Review and select an accepted development candidate

With both restricted development logins verified, run:

```sh
npm run db:plan:phac-publication:neon
```

This command uses only the publication credential in a read-only transaction, verifies the selected 110-resource ledger and compares its source metadata with the latest accepted archive ID. It never contacts PHAC or opens the raw archive. Expect `unchanged` when the latest accepted candidate is already selected (including the pinned baseline), or `review_required` for a valid newer candidate. Both statuses report the candidate ID, source digest, current expected release ID, source marker and YTD cutoff, 110 snapshots and `publicPublicationPerformed: false`. A conflicting marker, regressed period, missing release or differing baseline fails closed.

Run `npm run test:phac-development-review` (four tests), `npm run test:db:publication` locally and `npm run test:db:publication:neon` (two tests per database) before using the new write command. The integration suite uses synthetic releases and disposable schemas and roles, including recovery from the durable archive through the restricted ingestion role, an explicit reviewed projection, concurrent replay, correction, rollback and read-only plans before and after selection.

Only when the plan reports `review_required`, review the exact candidate's original source, current reuse terms and reporting scope before explicitly approving its selection. The source and accepted candidate IDs must match the successful private ingestion summary. Do not approve if the original data, the applicable noncommercial terms, methodology, attribution or reporting scope cannot be confirmed. A marker alone is not evidence of observation contents. The command below is an owner-operated private development write, not an unattended production release:

```sh
npm run db:publish:phac-development:neon -- \
  --approve-selected-noncommercial-release <candidate-id> <source-digest> <expected-release-id> <review-date-YYYY-MM-DD>
```

Replace the placeholders with exact values from the plan and the date of the actual review (UTC calendar date). The command rejects missing approval, a stale parent, mismatched digest, a future review date, the pinned already-selected baseline or a newer accepted candidate. It requires both separate ignored development credential files, validates their pinned endpoints and roles, and rechecks the development public snapshot baseline against the tracked build using the ingestion connection. It then recovers and validates the durable archived bytes, reconstructs the selected projection, and passes only that projection to the restricted publisher. The existing transaction lock serializes publication with ingestion; another accepted candidate superseding the reviewed ID stops the append. There is no public snapshot update, local file output, new grant, source request, GitHub secret or production access.

A successful write returns `accepted_development`, the selected release ID, 110 snapshots and `privatePublicationPerformed: true`. An exact replay with the same candidate and review date returns `unchanged` and makes no ledger insert, provided the candidate is still the latest accepted candidate. Both report `publicPublicationPerformed: false`. If the operation stops or a commit response is lost, inspect the plan and publication verification again before retrying. Never retry using different review values to bypass a rejection. The original pinned release should only produce an unchanged plan; do not manufacture a new source revision for an operational test.

### Plan the first production promotion (read-only)

After reviewing development selection, run:

```sh
npm run test:phac-promotion-plan
npm run db:plan:phac-promotion:neon
```

Expect five passing offline tests. The planner uses only the existing restricted development publication URL and the verified local tracked baseline. All ledger reads share one read-only repeatable-read transaction. It never connects to production, contacts the source, writes a file or accesses raw archive files.

| Result                        | Meaning                                                                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no_new_release`              | The selected release is still the tracked pinned baseline. No promotion is needed.                                                                                                                                  |
| `awaiting_development_review` | A newer accepted candidate exists but has not been selected through explicit development review. Stop.                                                                                                              |
| `promotion_review_required`   | The latest accepted candidate has been reviewed and selected privately. The plan binds its release ID, source digest, selected bundle digest, expected tracked baseline digest and complete target snapshot digest. |

The third result requires all 13 source-reported Canadian YTD observations, the reviewed dataset scope, identical approved geography and definitions, 108 unchanged resources, and the exact recomposed Measles map and details. WHO national and CDC US regional observations remain unchanged. The plan reuses accepted archive linkage and a trusted operator-reviewed ledger; it does not independently recheck the raw files or establish licensing authorization. The `promotionDigest` is a deterministic comparison identifier, not an approval token or a signature. Both `productionBaselineVerified` and `publicPublicationPerformed` are always false. The expected public baseline refers only to the current tracked first-release baseline, not an observed production state. A subsequent public release or unrelated baseline change requires a new baseline review rather than reusing this first-promotion plan.

The disposable publication integration suite also checks the planner through the restricted publisher with a synthetic corrected release. Hosted CI can verify that integration assertion; no additional live Neon regression run is necessary for the read-only planner. A real newer reviewed release, current reuse and calendar review, independent production baseline and permissions verification, transactional public publication with historical revision retention, and explicit owner approval remain prerequisites. The manual command below implements only the first promotion.

### Manual first PHAC publication

The existing `npm run test:db:publication` suite exercises the transaction locally and in CI. Use `npm run test:db:publication:neon` for disposable schemas on the pinned development endpoint. The test uses synthetic reviewed data and verifies rollback after a rejected journal insert, concurrent replay, restricted access, snapshot parity and stale baseline rejection.

Leave production disabled while the plan reports `no_new_release` or `awaiting_development_review`. For a real reviewed candidate, confirm reuse terms, reporting year, approved digest, production baseline, API permissions and recovery point with the owner. After explicit setup approval, the owner can run `database/phac-serving.sql` once inside a transaction on the independently verified target. It is excluded from migrations and creates a NOLOGIN role. Audit grants including inherited and default privileges before enabling that dedicated login. Keep the API and development roles separate.

Provide the direct TLS connection for `phac_serving_writer` as `PHAC_SERVING_URL` and the independently verified lowercase SHA-256 of the direct production hostname as `PHAC_SERVING_HOST_SHA256` in ignored local configuration (.env.phac-serving). Keep both out of frontend and CI configuration. The restricted development ledger connection comes from .env.phac-publication-development.

Only with explicit approval for the exact plan, run `npm run db:promote:phac -- --approve-first-production-release REVIEWED_DIGEST` with the approved digest substituted. The command rechecks the selection in a consistent development snapshot before connecting to the serving database. The two databases have independent transactions. Coordinate with other operators to avoid changing the selected release during promotion.

The serving transaction shares the import lock, checks all 110 resources and pinned PHAC history, appends 13 revisions, updates only the two Measles payloads and records the release. The original registry stays intact. Run metadata preserves the new attribution. An exact replay returns `unchanged`. If the connection drops around commit, inspect the journal and snapshot digest before retrying. Verify hosted API parity and browser behavior after publication. A later baseline or year requires separate review. No workflow invokes this command.
