# Development guide

See the [root README](../README.md) for the basic setup and the [database guide](../database/README.md) for PostgreSQL, Neon and Vercel workflows.

## Project-wide formatting

Use whitespace, line breaks or headings for spacing. Never use dots, middle dots or bullet points as decorative spacers or separators. Use bullets only for genuine lists. This applies to all project communication and output. See [project instructions](../AGENTS.md).

## Script organization

Run the existing `npm run` commands from the repository root. Their names are unchanged.

| Directory                    | Purpose                                                             |
| ---------------------------- | ------------------------------------------------------------------- |
| `scripts/retrieve/`          | Official source retrieval and private staging                       |
| `scripts/prepare/`           | Source readers and observation preparation                          |
| `scripts/snapshots/`         | Catalog, map snapshot, candidate and release builders               |
| `scripts/verification/`      | Published API parity and local hosted preview                       |
| `scripts/tests/sources/`     | Source adapters, observation contracts and Python preparation tests |
| `scripts/tests/snapshots/`   | Catalog, publication, release and production build tests            |
| `scripts/tests/application/` | Globe, search, visualization and resource loading tests             |

Database import and backend API tests remain in their existing directories.

## Verification

Run the relevant tests for each change:

```sh
npm run build
npm run preview
npm run lint
node --test scripts/tests/*/*.test.js
npm run test:mexico
npm run test:shared
npm run test:dengue
npm run test:api
```

The Mexico preparation tests require Python 3. Run Prettier on changed files. See the [roadmap](roadmap.md) for the development workflow and completion criteria.

## Loading performance

The app now loads compact, precomputed map snapshots only when their disease is selected. Detailed source records load separately when **Learn more** opens. Mexico's catalog and individual weekly snapshots are also loaded on demand. Loaded resources are cached for reuse within the session, with loading and retry states available in the interface.

The initial production JavaScript bundle decreased from approximately 11.46 MB to 0.66 MB (uncompressed, about a 94% reduction). The production manifest test enforces a 750 KB initial JavaScript budget and checks that surveillance datasets are not statically included in the entry's dependency graph. Deferred datasets still have their own download costs.

`npm run build` automatically regenerates the map snapshots before bundling. To verify the production loading budget, run `node --test scripts/tests/snapshots/loading-build.test.js` after a build.

## Automated PHAC ingestion (Phase 8.4)

Follow the [private ingestion database workflow](../database/README.md#private-phac-ingestion-archive-phase-84). Run the staged-source tests, the two ingestion database integration tests locally and on the verified Neon development branch, and the existing database integration test. Do not run new data through the ordinary published sync path; real staged PHAC releases remain private. Phase 8.5 introduces CI and a restricted source-marker schedule below; Phase 8.7 adds a separately guarded development-only workflow and transfers the weekly schedule to it.

## GitHub Actions (Phase 8.5)

CI and the metadata-only source check require no real database connection string or deployment secret. The Phase 8.7 private development workflow uses its own restricted environment secret and is documented separately below.

| Workflow                          | Trigger                                                       | Scope                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI                                | Push to main, pull request targeting main, or manual dispatch | Formatting, lint, production build, regression tests, Python preparation tests, database migrations and imports in an ephemeral PostgreSQL 17 service      |
| PHAC source check (metadata only) | Manual dispatch on main                                       | Official update timestamp only; compare with the tracked reviewed publication marker, no counts, private raw archives, database connections or publication |

The source check uses the existing allowlisted `updateDate.csv` endpoint and bounded retrieval (15-second response timeout, one transient retry, no redirects, credential-free). Its maximum workflow duration is five minutes. A matching marker is not evidence of byte-identical observation datasets; a newer marker is a notification to retrieve and validate locally, not accepted data, and an older marker fails for review. No source raw files, database credentials or candidate artifacts are uploaded or cached. Phase 8.4 originally kept the private archive local. The owner has since selected the private Neon development archive. The marker job remains available for manual diagnostics; the separately guarded Phase 8.7 workflow takes over the weekly schedule. Reporting-year rollover still requires explicit review.

### Local preflight (no cloud or live source requests)

```sh
npm run test:phac-marker
npm run format:check
npm run lint
```

Expect five new marker tests to pass. To exercise the complete no-secret CI test set locally, first run `npm run build`, then `npm run test:ci` and `npm run test:mexico`. Build precedes the test suite so production-manifest checks actually execute. All source checksum tests run in CI. Preserve the byte-for-byte dengue evidence files listed in `.gitattributes` when refreshing data. Existing database integration tests also run in CI using only a temporary PostgreSQL service with a disposable test-only password. CI uses checked-in source evidence and synthetic new PHAC fixtures, not private downloaded files.

### CI and manual marker verification

1. Review and commit the workflow changes yourself; ideally verify CI in a pull request first. A push/merge to main may trigger the separately configured Vercel deployment, so obtain owner approval before merging. The workflows themselves do not deploy.
2. After the workflow files are on main, go to **Actions → CI** and verify the push run, or use **Run workflow**. All steps must pass, including the build parity and database tests. The known bundle-size warning is not a build failure.
3. Go to **Actions → PHAC source check (metadata only) → Run workflow**, select main and run once. Read the output of the marker step. Valid outcomes are `marker_matches_published` or `marker_newer_than_published`; the latter requires local source review. A regressed marker, access denial or malformed response is a failure. Do not bypass blocked access. Successful metadata-only checks do not constitute actual runner access to the observation files.
4. If a marker indicates possible new data, follow the private ingestion procedure below. No GitHub job can promote the private candidate. Keep the last accepted data if any check or validation fails.

CI cancels superseded runs per ref; PHAC checks share a single concurrency group and do not cancel processing mid-request. Workflows use read-only repository permissions, pinned action commits and non-persisted checkout credentials. There are no repository secrets to configure for this checkpoint. If future approved automation needs Neon, use a separately provisioned development-only role with an environment-scoped secret and verified development endpoint; do not reuse the Vercel production API role or put credentials in the workflow. The owner chose private Neon storage. The Phase 8.7 development workflow below uses this role; production automation is still pending.

See GitHub's [workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) and [PostgreSQL service container guide](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers) for workflow behavior.

## PHAC monitoring and recovery (Phase 8.6)

Open the PHAC workflow run summary for a timestamp comparison and suggested action. The check emits a GitHub notice for a matching marker, a warning for a newer or potentially delayed marker, and an error with a nonzero exit for a regression or failed check. Warnings appear in Actions. No email, webhook or issue is sent by this code. Check the run history for missed runs since a job that never starts cannot produce its own alert.

The pilot uses **more than eight calendar days** since the PHAC update date as a possible delay, allowing a weekly interval plus one grace day. Compare calendar dates using the UTC check date because PHAC supplies no marker timezone. Holidays can delay reporting. A newer marker may itself be old. The published Canadian YTD cutoff comes from tracked provenance. The live cutoff remains unknown until full retrieval and validation. Publication time stays null because these commands do not publish. The archive's accepted_at records private acceptance only.

Local retrieval, preparation and private ingestion emit one-line JSON events alongside existing success output. Use the source digest to correlate runs. The private archive keeps accepted release history. Console output is transient unless retained privately by the operator. Keep logs and backups outside Git. The metadata-only diagnostic makes no Neon connections. Weekly private ingestion uses the existing scheduled request window and connects only to development after validation.

- **Newer marker** — Run `npm run retrieve:phac-measles`, then `npm run prepare:staged-phac-measles`. Review the source, scope, year and candidate before following the [restricted writer procedure](../database/README.md#private-phac-ingestion-archive-phase-84). A later update at the same cutoff is a revision. A later cutoff is a new period.
- **Unavailable or delayed** — Check the official report and publication calendar. Allow the bounded retry to finish. Retry manually once after service recovers. Stop on access restrictions or rate limits.
- **Invalid, rejected or regressed** — Preserve the last accepted release. Inspect the original private evidence, schema and reporting calendar. For a database mismatch use the read-only baseline diagnostic. Do not override the digest automatically. Review locks before removing any abandoned lock.
- **Recovery** — A failed private transaction rolls back. Replay the same validated ID after correcting the cause. For a prior accepted release, follow [archive recovery](../database/README.md#archive-and-recovery) into a separate private location, verify resource hashes and retain subsequent revisions. Any public rollback requires independent review and explicit owner approval.

## Phase 8.7 release checks

Run `npm run test:retrieve:phac-measles` offline. Expect nine passes. The weekly timeout fixture interrupts a partial download twice, checks the previous successful record and archive directory, then replays the original release. Existing staged tests cover revisions and blocked rollover. The private database tests cover rollback and recovery. Reuse passing results for unchanged code.

Verify Neon development first. Confirm the pooled URL in the local configuration targets development, start `npm run dev:neon`, then run `npm run verify:api -- http://localhost:5173 local` in another terminal using the printed port. Expect 110 matching resources and all invalid requests rejected. Stop on any mismatch.

In the Neon SQL editor on the same branch, substitute the actual API login for `API_ROLE`. Run as the branch administrator. No password is needed in the query.

```sql
WITH api AS (
  SELECT oid, rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls
  FROM pg_roles WHERE rolname = 'API_ROLE'
)
SELECT has_table_privilege(api.oid, 'public.map_snapshots', 'SELECT') AS reads_snapshots,
       rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls AS elevated,
       has_schema_privilege(api.oid, 'public', 'CREATE') AS creates_public,
       EXISTS (
         SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname IN ('public', 'phac_ingestion_dev', 'phac_publication_dev')
           AND c.relkind IN ('r','p','v','f')
           AND (has_table_privilege(api.oid, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
             OR has_any_column_privilege(api.oid, c.oid, 'INSERT,UPDATE,REFERENCES'))
       ) AS writes_tables,
       EXISTS (
         SELECT FROM pg_namespace n WHERE n.nspname IN ('phac_ingestion_dev', 'phac_publication_dev')
         AND has_schema_privilege(api.oid, n.oid, 'USAGE,CREATE')
       ) AS archive_access
FROM api;
```

Expect one row with only `reads_snapshots` true. Stop on a missing role or unexpected privilege. Also inspect role memberships, executable security-definer functions and private table grants before certifying least privilege. This query checks direct and inherited effective privileges within the named schemas.

After development passes, repeat the read-only role review for the production API login and run `npm run verify:api -- https://disease-outbreak-nu.vercel.app hosted` against the current release. Check Measles in the browser at national and Canadian and US regional levels. Confirm WHO monthly periods remain separate from PHAC and CDC year-to-date cutoffs. Record results without credentials.

The scheduled job checks metadata only. [Private Neon development storage](../database/README.md#private-neon-development-archive-and-reviewed-release-history) and restricted writer permissions are verified. Production sync and unattended publication each require explicit approval. Repeat hosted checks after any approved release.

### Manual private Neon development ingestion

The `PHAC private development ingestion` workflow supports manual dispatch on main and owner-opted-in weekly execution. It shares the marker job's concurrency group, uses a ten-minute job timeout, pins the existing actions, disables package caching and install scripts, and has read-only GitHub repository permissions. It validates the configured development endpoint before requesting official source files. The source retrieval process receives no database secret. Full source validation rebuilds the complete candidate in memory before opening Neon; the restricted archive import rechecks role permissions and the published baseline. Exact source replays do not insert observations, mutate snapshots or replace the original retrieval metadata. A fresh runner may report retrieval status `new` even for known bytes; the durable archive's sync status determines whether an actual release was accepted.

Only the four original official CSVs are downloaded to ignored temporary storage. The workflow never uploads artifacts, caches private files or runs production publication; it removes the temporary downloads at the end. Accepted new releases are archived privately on Neon development; invalid/restricted/2027 rollover inputs stop before acceptance. The old metadata-only cron is removed in the schedule migration, while manual diagnostics remain available. The source digest, reporting dates, private archive ID, inserted revision count and validated resource count are operational metadata, not evidence of publication.

For changes to the ingestion or replay implementation, run the focused verification before committing (reuse passing results when that code is unchanged):

```sh
npm run test:phac-monitor
npm run test:db:publication
npm run test:db:publication:neon
```

Expect eight monitoring tests and two passing integration tests on each database. The revised integration test simulates a fresh acquisition timestamp for identical source bytes, checks the original database row versions and observation/payload counts, and rejects an unexpected attribution change. CI also runs the full existing source, snapshot and database regression suites.

After owner-reviewed changes are on main and CI is green, configure a new GitHub environment named `phac-development` in **Settings → Environments**. Under deployment branches and tags, allow only the branch `main`. Do not configure any production credentials, owner URL or API key. Add an **environment secret** (not a repository variable) called `PHAC_DEVELOPMENT_INGESTION_URL` with the existing restricted connection value from the ignored `.env.phac-development` file. On macOS, in the repository terminal use:

```sh
node --env-file=.env.phac-development -e 'const value = process.env.PHAC_DEVELOPMENT_INGESTION_URL; if (!value) process.exit(1); process.stdout.write(value)' | pbcopy
```

Paste directly into the environment secret value field; save it and clear the clipboard with `pbcopy </dev/null`. Never paste the value into chat, screenshots, shell arguments, workflow YAML, or a repository variable. GitHub stores the URL as a secret; repository maintainers able to modify trusted main-branch workflows must be trusted with that development role. The credential can append private archive history but has no public snapshot write or publication ledger access. The application and production API role remain separate.

In Actions, manually dispatch **PHAC private development ingestion** on main. Review the job summary. On the previously pinned official bytes the expected archive result is `unchanged`, zero inserts, 110 snapshots, and no publication. If a valid later 2026 release exists the result may be `accepted_private`, 13 inserted revisions and 110 snapshots. A second successful dispatch against identical bytes should be unchanged with the same accepted ID. Stop on a failure; if a transaction's commit response was lost, compare the durable accepted state and replay after review. A first successful hosted run does not prove indefinite source availability. Enable scheduling only after both hosted runs pass and the owner reviews the schedule migration. No public data updates, deployment or production synchronization are authorized here.

GitHub's [environment configuration guide](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) describes branch restrictions and environment secrets.

### Weekly private development ingestion

The Tuesday 15:17 UTC schedule (9:17 AM Central in winter, 10:17 AM in summer) moves from the metadata-only workflow to the private development ingestion workflow. There is exactly one scheduled PHAC workflow. Both manual workflows remain available on main and share the existing concurrency group. The schedule is subject to GitHub runner delays. The ingestion summary retains the existing eight-day reporting-delay warning, using the fresh validated retrieval timestamp and official update marker without additional source requests. A delayed but valid unchanged release is not a failed ingestion.

1. Review the workflow changes and commit/push them yourself. Verify CI on main. The previous metadata-only schedule stops when this migration reaches main.
2. In **Settings → Secrets and variables → Actions → Variables**, create the non-secret **repository variable** `PHAC_DEVELOPMENT_INGESTION_ENABLED` with value `true`. Do not create a new database secret or use an owner connection. The existing `phac-development` environment secret remains unchanged.
3. Remove the retired `PHAC_SOURCE_CHECK_ENABLED` repository variable if present; it has no effect on the migrated workflows.
4. After the first scheduled run, verify the ingestion summary. Expected results are `unchanged` for identical bytes, or `accepted_private` for a validated new release. Confirm 110 validated resources and no public publication. A failing or skipped run is not evidence of new data acceptance. The 2027 reporting-year rollover still requires adapter review; do not override its guard.

To pause weekly retrieval, set `PHAC_DEVELOPMENT_INGESTION_ENABLED=false` or delete it. There is no automatic metadata-check fallback during a pause; run the metadata-only workflow manually if needed. Manual ingestion also remains available on main. The switch prevents future scheduled jobs from starting, not a transaction already running. The scheduled ingestion writer may read the development snapshot baseline for validation but cannot modify it or access the publication ledger, production credentials or production database.
