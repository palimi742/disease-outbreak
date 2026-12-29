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

Follow the [private ingestion database workflow](../database/README.md#private-phac-ingestion-archive-phase-84). Run the staged-source tests, the two ingestion database integration tests locally and on the verified Neon development branch, and the existing database integration test. Do not run new data through the ordinary published sync path; real staged PHAC releases remain local-only. Phase 8.5 introduces CI and a restricted source-marker schedule below.

## GitHub Actions (Phase 8.5)

Two workflows are defined in `.github/workflows/`. Neither requires a real database connection string or deployment secret.

| Workflow                          | Trigger                                                                                                  | Scope                                                                                                                                                      |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI                                | Push to main, pull request targeting main, or manual dispatch                                            | Formatting, lint, production build, regression tests, Python preparation tests, database migrations and imports in an ephemeral PostgreSQL 17 service      |
| PHAC source check (metadata only) | Manual dispatch on main; opt-in weekly Tuesday 15:17 UTC (9:17 AM Central in winter, 10:17 AM in summer) | Official update timestamp only; compare with the tracked reviewed publication marker, no counts, private raw archives, database connections or publication |

The source check uses the existing allowlisted `updateDate.csv` endpoint and bounded retrieval (15-second response timeout, one transient retry, no redirects, credential-free). Its maximum workflow duration is five minutes. A matching marker is not evidence of byte-identical observation datasets; a newer marker is a notification to retrieve and validate locally, not accepted data, and an older marker fails for review. No source raw files, database credentials or candidate artifacts are uploaded or cached. The original private archive in Phase 8.4 remains local pending storage/reuse approval, including 2027 rollover validation. Run full retrieval, preparation and private synchronization only on the authorized local machine.

### Local preflight (no cloud or live source requests)

```sh
npm run test:phac-marker
npm run format:check
npm run lint
```

Expect five new marker tests to pass. To exercise the complete no-secret CI test set locally, first run `npm run build`, then `npm run test:ci` and `npm run test:mexico`. Build precedes the test suite so production-manifest checks actually execute. All source checksum tests run in CI. Preserve the byte-for-byte dengue evidence files listed in `.gitattributes` when refreshing data. Existing database integration tests also run in CI using only a temporary PostgreSQL service with a disposable test-only password. CI uses checked-in source evidence and synthetic new PHAC fixtures, not private downloaded files.

### First hosted verification and schedule opt-in

1. Review and commit the workflow changes yourself; ideally verify CI in a pull request first. A push/merge to main may trigger the separately configured Vercel deployment, so obtain owner approval before merging. The workflows themselves do not deploy.
2. After the workflow files are on main, go to **Actions → CI** and verify the push run, or use **Run workflow**. All steps must pass, including the build parity and database tests. The known bundle-size warning is not a build failure.
3. Go to **Actions → PHAC source check (metadata only) → Run workflow**, select main and run once. Read the output of the marker step. Valid outcomes are `marker_matches_published` or `marker_newer_than_published`; the latter requires local source review. A regressed marker, access denial or malformed response is a failure. Do not bypass blocked access. Successful metadata-only checks do not constitute actual runner access to the observation files.
4. Only after the manual run succeeds, go to **Settings → Secrets and variables → Actions → Variables** and create the repository variable `PHAC_SOURCE_CHECK_ENABLED` with value `true`. This enables the weekly check. Remove it or set it to `false` to skip scheduled source jobs. Manual dispatch remains available. The schedule is UTC and execution may be delayed by GitHub; it is not a guaranteed publication time.
5. If a marker indicates possible new data, follow the existing local retrieval/preparation/archive workflow. No GitHub job can promote the private candidate. Keep the last accepted data if any check or validation fails.

CI cancels superseded runs per ref; PHAC checks share a single concurrency group and do not cancel processing mid-request. Workflows use read-only repository permissions, pinned action commits and non-persisted checkout credentials. There are no repository secrets to configure for this checkpoint. If future approved automation needs Neon, use a separately provisioned development-only role with an environment-scoped secret and verified development endpoint; do not reuse the Vercel production API role or put credentials in the workflow. The owner chose private Neon storage. Hosted full acquisition and production automation are still pending.

See GitHub's [workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) and [PostgreSQL service container guide](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers) for workflow behavior.

## PHAC monitoring and recovery (Phase 8.6)

Open the PHAC workflow run summary for a timestamp comparison and suggested action. The check emits a GitHub notice for a matching marker, a warning for a newer or potentially delayed marker, and an error with a nonzero exit for a regression or failed check. Warnings appear in Actions. No email, webhook or issue is sent by this code. Check the run history for missed runs since a job that never starts cannot produce its own alert.

The pilot uses **more than eight calendar days** since the PHAC update date as a possible delay, allowing a weekly interval plus one grace day. Compare calendar dates using the UTC check date because PHAC supplies no marker timezone. Holidays can delay reporting. A newer marker may itself be old. The published Canadian YTD cutoff comes from tracked provenance. The live cutoff remains unknown until full local retrieval and validation. Publication time stays null because these commands do not publish. The archive's accepted_at records private acceptance only.

Local retrieval, preparation and private ingestion emit one-line JSON events alongside existing success output. Use the source digest to correlate runs. The private archive keeps accepted release history. Console output is transient unless retained privately by the operator. Keep logs and backups outside Git. No additional scheduled requests or Neon connections are required.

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

The scheduled job checks metadata only. Keep raw files local until [private Neon development storage](../database/README.md#private-neon-development-archive-and-reviewed-release-history) and restricted writer permissions are verified. Production sync and unattended publication each require explicit approval. Repeat hosted checks after any approved release.
