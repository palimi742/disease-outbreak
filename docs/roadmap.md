# Disease Tracker development roadmap

Updated: 2026-12-30 (local date).

## Product goal

A user can search for a supported disease, choose a location on the interactive globe, and see available surveillance measurements with their actual reporting dates, definitions and sources. The application should support new diseases through reusable data contracts and visualization components rather than requiring a rewrite of the globe.

The map is a surveillance explorer, not a real-time estimate of infection risk. Publication depends on verified source coverage and reuse terms. Missing, suppressed and invalid observations must never be presented as reported zero.

## Completed foundation (phases 1–4)

- [x] Interactive globe, disease and location search, legends and source details.
- [x] Influenza and dengue map datasets, shared surveillance contracts, and compact on-demand snapshots.
- [x] PostgreSQL storage for diseases, metrics, sources, locations, observations and revisions.
- [x] Neon development and production branches and read-only hosted Vercel map API.
- [x] Targeted production browser verification for dengue, influenza and influenza details.

See [project status](project-status.md) for evidence and limitations. Phase 5 verification below covers all published API resources and targeted browser regression checks; Mexico weekly-control behavior was checked locally. Broader UI regression coverage remains future work.

## Phase 5 — Dynamic disease catalog (complete)

The catalog is generated from published map data and is now the source of disease search in all data modes. The map API serves only published snapshots; Phase 6.4 resolves resources from the catalog and period indexes. All three code paths have been exercised locally, including real PostgreSQL and the hosted handlers in a production-style preview; Neon development integration, API parity and browser checks passed, and production snapshot parity and read-only-role permissions are verified after sync. The owner confirmed that the live Vercel API parity check and targeted browser tests passed.

- [x] **5.1 — Define the catalog contract:** stable disease IDs, names, aliases, supported metrics and available map/detail resources. See [disease catalog contract](disease-catalog.md).
- [x] **5.2 — Generate the catalog** from validated published snapshots. The static build and database import candidate share `disease-catalog.json`; see [catalog publication](disease-catalog.md#catalog-generation-and-publication-phase-52).
- [x] **5.3 — Expose a read-only endpoint** `GET /api/diseases` in hosted and local API code, with the generated static catalog for offline development.
- [x] **5.4 — Connect disease search:** search names and aliases, handle empty results and loading/retry states, and use stable IDs for selection.
- [x] Make diseases without published data unavailable for map selection rather than displaying a misleading empty map. Initially, only influenza and dengue are supported.
- [x] **5.5 — Verify all data modes:** static, local PostgreSQL, hosted-mode local preview, Neon development and live Vercel passed. Production sync and all 108 published API resources were verified, three invalid requests were rejected, and the dedicated read-only database role was preserved.

**Done when:** the frontend discovers supported diseases from the catalog, search works in all three data modes, published map resources and catalog entries agree, and automated tests cover missing/unpublished entries, errors and existing disease selection.

## Phase 6 — Reusable disease visualization (complete)

- [x] **6.1 — Shared visualization contract:** define observation lookup, metric identity and unit, color/description callbacks, selection state, legend configuration, source details and loading/retry. See [disease view contract](disease-view.md).
- [x] **6.2 — Disease adapters:** extract influenza (including Mexico) and dengue decisions into view adapters and select the active view by stable ID. Keep the existing components and data loaders compatible.
- [x] **6.3 — Generic visualization:** shared globe, legend, selection card and dialog consume adapter-provided presentation inputs. Existing disease panels retain source definitions, missing/zero handling, dates and geographic scope. Implementation complete; owner confirmed the nine-item manual regression checklist passed.
- [x] **6.4 — Generic data loading:** resolve map/detail paths from the catalog, validate period indexes and authorize only published paths on the API. Generate lazy static imports from the same validated publication set; retain session caching and retry behavior. Implementation complete; owner confirmed full local API parity (108 resources, five rejected requests). Build-budget and live hosted verification passed in Phase 6.6.
- [x] **6.5 — Specialized features:** keep one worldwide influenza test-positivity map and present Mexico's classified-case share, weekly history and patient settings as a separately labeled report in Learn more for Mexican states. Implementation complete; owner confirmed the live application works after Phase 6.6 verification.
- [x] **6.6 — Testing and deployment:** owner verified lint, build, loading budget, 106 of 107 JavaScript tests (known Alberta checksum exception), three Mexico Python tests, local PostgreSQL, Neon development and hosted API parity (108 resources and five rejected requests in each database mode). Owner confirmed the live application works after deployment; browser verification is owner-reported. See [project status](project-status.md).

**Done when:** a new compatible disease can be registered with a validated adapter, catalog metadata and published snapshots without modifying the main application or adding a separate globe implementation. Existing influenza and dengue data, source interpretations and specialized controls must remain intact, with Mexico's distinct report kept separate from the globe.

## Phase 7 — Expand disease coverage (Measles released; further expansion ongoing)

The [candidate source review](phase-7-source-review.md) compares measles, RSV, COVID-19, mpox, cholera and malaria. **Owner-selected third disease: measles**, subject to source acceptance. Start with an official WHO national monthly dataset; introduce US/Canadian coverage only after the global integration is verified. The other candidates remain research targets, not published diseases.

### 7.1 — Source selection and plan approval

- [x] Compare official sources, reporting cadence, geographic resolution, definitions, accessibility, reuse conditions and potential for automated ingestion.
- [x] Propose one initial source, disease order and implementation workflow.
- [x] Owner approved measles and the WHO national monthly scope on December 23, 2026; regional coverage is deferred.

### 7.2 — Acquire and accept the source (local preparation approved; public reuse pending)

In progress; the owner acquired all three official files, and 2025–2026 source totals reconcile across them. Onset-month basis and provisional classification limitations are documented. Same-day repeat retrieval matched all three original artifacts byte-for-byte and by SHA-256. The owner directed us to preserve source values without alteration. Literal zeros are provisional source counts, not evidence of complete reporting; retain negative historical values unchanged in the archive and quarantine them from the nonnegative serving metric. The owner approved continuing private local preparation on December 23 without contacting WHO at this time; public reuse clearance remains unresolved. The proposed metric and coverage rule are for local preview only and require owner review before publication. See the [measles acquisition notes](../data/raw/who/measles/README.md). Do not commit source-derived artifacts, register public snapshots, synchronize a cloud database or release Measles until public reuse is cleared.

- [x] Download the original WHO measles classification workbook and companion methodology/reporting artifacts; verify December 2026 release (matched companion cutoff December 8), official access routes and same-day re-download reproducibility.
- [ ] Document source terms and obtain any necessary permission for transformation, redistribution and publication; preserve allowed original bytes, SHA-256, source URL, retrieval/check dates, country attribution and notices under `data/raw/`.
- [x] Quantify country/month coverage, mapped countries, absent rows and literal zeros; inspect unknown codes, duplicates, classification overlap and provisional/revision methodology. Reconcile 2025–2026 classifications across official artifacts. Formal zero-reporting and negative-count interpretation remain qualified; do not infer completeness or correct the source values.
- [ ] Agree on the precise source-reported metric (proposed provisional reported measles cases, not definitively confirmed), period/date basis, current year and adequate-coverage selection rule. Prefer a common closed month with adequate coverage; don't fill missing countries from older periods without an explicit approved policy. If the source or reuse terms fail, stop and revisit 7.1.

### 7.3 — Prepare and validate observations (complete, local only)

- [x] Add stable disease/metric identities and one source adapter using the existing surveillance registry and `acceptBundle` contract. Map source codes to existing geographic IDs and preserve original source fields, periods, status and provenance. Add a repeatable preparation command that stages the private output and refuses invalid input.
- [x] Keep null/missing and invalid records distinct from explicit zero; reject duplicate identities, unexpected values/dates and classification inconsistencies. No suppression code was found in this pinned release. Preserve all original historical records in the archive, including quarantined negative values, separately from the proposed 2026 current-month selection.
- [x] Add fixture-based adapter tests, pinned artifact parity, reporting-period and geography checks; local preparation completed successfully. Synthetic fixtures never become source observations.
- [x] Owner confirmed all requested Phase 7.3 tests and lint passed and committed `0babc8a`. Proceed with August 2026 as the proposed private preview month, not a final public-selection decision. No normal published catalog/visualization changes until a separately reviewed publication gate.

### 7.4 — Build and verify private local candidate snapshots (complete, local only)

Public reuse review remains a prerequisite for any tracked/static or API publication. The isolated `prepare:measles-maps` command builds a private candidate by composing the ordinary two-disease snapshot builder with a Measles map/detail pair and the existing catalog validator. Output is under the ignored WHO downloads directory, not the normal static build. Do not bypass the release gate by importing candidate resources into the normal build or database sync.

- [x] Compose the existing `buildSnapshots()` output with a compact Measles map/deferred detail pair in an isolated builder. Validate the three-disease candidate using the existing catalog and resource validators without registering it in the published builder or loaders.
- [x] Keep the normal static build, API routes, database schema and snapshot path authorization unchanged. Private candidate generation succeeded with 110 resources (108 baseline paths plus two), and all 107 other existing payloads matched. Normal catalog still advertises only Influenza and Dengue.
- [x] Validate candidate map/detail/selected observation parity and catalog membership via source checks and existing catalog validator. No source history, fake observations or regional estimates in the candidate.
- [x] Owner confirmed all four requested checks passed and committed `8783310`. Phase 7.4 is complete for private use; this is not a cloud deployment.

### 7.5 — Connect the reusable visualization (complete, local only)

- [x] Register the Measles adapter in the fixed-order `useDiseaseView` hook; reuse shared selection, legend, formatting, detail loading and retry. Keep `App.jsx` unchanged; use an optional generic geography mode so national-only overviews render country outlines without changing existing regional disease behavior. Opt-in loopback-only `dev:measles` serves three validated private candidate resources; normal static, database and hosted modes remain on the existing catalog.
- [x] Use the source-confirmed provisional reported-case metric, onset month, units and dates. National outlines show national reports at overview zoom; close zoom displays strict no-data for unsupported subdivisions (including Mexican states). Country search returns to the national outline. Literal zeros retain a qualified zero value.
- [x] Owner confirmed all seven requested automated checks passed and committed `6757dd3`. Browser screenshots and owner confirmation verified discovery, national/region scope, source details, and corrected globe colors. Broader browser and network/retry checks remain in 7.6. No release until separate publication approval.

### 7.6 — Verify global integration in all data modes (in progress)

- [ ] Owner runs lint, full test suites, production build and loading-budget/isolation checks, then normal static and private preview manual checklists. Production still has 108 resources; the private candidate has 110. Record actual results including known Alberta checksum failure and chunk-size warning; do not hide new failures. See [Phase 7.6 verification](phase-7-verification.md).
- [ ] Owner verifies local PostgreSQL import/replay/rollback and full API parity, then checks the Neon development branch and verifies existing published parity there. No production writes and no private Measles DB sync. Reuse current 108-resource baseline without an unnecessary sync if parity matches. Test the hosted-mode preview using read-only local development database sessions; separately verify Neon development parity.
- [ ] Update source notices, methodology, status and checklist; stop at a commit checkpoint with a proposed message and summary.

### 7.7 — Approve, publish and verify the third disease (complete; national Measles live)

- [x] Review the release sequence and source terms. See [Phase 7.7 release review](phase-7-release.md). Current live frontend compatibility must be verified, not assumed; coordinate an adapter-compatible frontend and catalog sync, preserve existing snapshots and read-only API role, and prepare rollback.
- [x] Record the owner-accepted extraction interpretation and prepare the separate selected-month release candidate. No written WHO authorization is claimed; private archive/workbook guards remain.
- [x] Owner verified Neon development: isolated database test, 135 inserted observations, 110 snapshots, API parity and browser checks.
- [x] Owner approved production sync, confirmed compatible Vercel deployment and recovery history, imported 135 rows and 110 resources, passed hosted parity (five rejected requests) and the live browser checklist. The read-only API role was not changed; independent permission re-audit remains unconfirmed. See release verification.

### 7.8 — Extend regional coverage (US and Canada releases complete)

- [x] Acquire and inspect the official CDC Measles jurisdiction map; repeated downloads matched and 2026 resident counts reconcile. See [CDC regional measles acquisition review](../data/raw/cdc/measles/README.md). Owner approved continuing with a separate 2026 year-to-date confirmed resident metric. National-only Phase 7.7 production release is verified; CDC regional publication is separate.

- [x] Prepare and verify the private CDC candidate using the shared surveillance contract; retain separate partial New York/NYC observations, reject invalid rows, and keep the WHO national snapshot unchanged. Owner verification: 52 jurisdiction reports, 50 mapped, five explicit zeros, 9,191 resident cases reconciled; all four CDC and 21 shared tests passed, lint clean. Committed as `39cfc78`.
- [x] Build and verify the isolated CDC regional snapshot candidate: 110 resource paths, 107 unchanged complete payloads, 135 unchanged WHO national rows, 52 separate CDC regional rows (50 with matching geometry), two Measles metrics. Owner confirmed all five candidate, 12 catalog, six Measles view, and two build isolation tests passed; lint and production build passed. Committed as `085c0fa`. Normal publication remains national-only until separate release approval.
- [x] Verify US regional visualization in the isolated CDC preview. Close zoom with visible US subdivisions adds the separate blue CDC legend while retaining WHO national colors on their own warm scale; zoom out or rotate away removes only the CDC legend. State selection retains its own labeled observation, NY stays unmapped with both jurisdictions in details. Owner confirmed browser and requested automated checks passed before release.
- [x] Prepare and verify a separate national-plus-US CDC release using the normal snapshot/database pipeline. Local release preparation completed: 52 selected CDC rows, 110 resources, 107 unchanged payloads. Owner confirmed local database verification, Neon development sync and API parity, and production sync (52 inserted, 110 snapshots). Owner confirmed hosted verification (110 resources, five rejected requests) and the live Texas count. Released in commit `d788b2c`; US regional coverage complete.
- [x] Phase 7.8.7: PHAC Canadian regional source acquisition and review completed (four repeat-matched CSVs, 13 mapped jurisdictions, five literal zeros, 1,130 regional reports excluding two separately reported visitors; weeks 1–49 of 2026). Regional totals include confirmed and probable cases, with no classification split by jurisdiction. See [PHAC Measles acquisition review](../data/raw/phac/measles/README.md). Owner approved local preparation of the distinct PHAC metric. The adapter and pinned provenance now regenerate a private 13-observation bundle; preparation succeeded with the expected counts. Local Canadian snapshot and visualization preview implemented: 13 PHAC rows, all 135 WHO and 52 CDC rows unchanged, 110 resources, 107 unchanged payloads. Separate green PHAC legend appears at Canadian subdivision zoom alongside the blue CDC and WHO legends where applicable. Focused preparation/view tests and lint passed; owner confirmed all five browser checks passed. Owner requested improved contrast; lowered source-specific display caps (WHO and CDC 1,000+, PHAC 500+). Owner confirmed the revised preview works. Prepared the normal local release with 13 PHAC observations, five zeros, 110 resources and 107 unchanged payloads. Owner reported local checks, successful Neon development sync/API parity, and successful production sync (13 inserted, 110 snapshots). Release commit `0dfa5aa` is present on `main` and `origin/main`; owner confirmed hosted API and live browser verification passed. Canadian regional coverage complete. Never substitute national counts or combine incompatible streams.
- [x] Review Measles reporting-period comparability before Canadian production release. Verified the original WHO 2026 cumulative totals in the pinned reporting workbook (157 mapped countries versus 129 in August). Different cutoffs, case definitions and completeness still prevent harmonized comparisons. See [Measles reporting-period review](phase-7-measles-period-review.md).
- [x] Reporting-period decision: retain the current WHO monthly national view for the Canadian regional release. Preserve distinct CDC and PHAC year-to-date metrics, legends, and caveats. Defer the reusable monthly timeline slider and compatible regional period research to Phase 10; the WHO cumulative alternative remains documented but not selected.
- [ ] Once measles is stable, review the next candidate with the owner and repeat the same workflow. Continue influenza/dengue coverage research as appropriate. Automated scheduled ingestion remains Phase 8.

### Verification checkpoints

Run commands from the repository root. The owner runs automated tests and browser verification; provide tailored expected results for each subphase. The current commands below are the existing baseline, not a claim that new disease-specific commands already exist.

```sh
npm run test:shared
npm run test:catalog
npm run test:api
npm run test:search
npm run lint
npm run build
node --test scripts/tests/snapshots/loading-build.test.js
node --test scripts/tests/*/*.test.js backend/*.test.js
npm run test:mexico
npm run preview
```

Expect the new adapter and contract tests to pass, all existing tests to remain green except the documented Alberta artifact mismatch, all three Mexico Python tests to pass, and the initial JavaScript to remain below 750 KB with disease resources lazy-loaded. The normal build isolation test must exclude the private Measles map/detail pair; verify their deferred loading in the private preview. The existing build-size warning is not a waiver for new regressions.

Manual checklist: search by name/alias, choose a source-verified country with a nonzero count and an explicit zero if supplied, choose a missing country and unsupported subdivision, compare dates/definitions/source details, check lazy loading and error/retry, switch to influenza and dengue and back, verify Texas and Mexico supplementary-report behavior using the saved Phase 6 baseline, and confirm unpublished diseases are excluded.

After local checks, start PostgreSQL if needed and run the following in the local environment (use its actual printed port for parity):

```sh
npm run test:db
npm run db:sync
npm run dev:db
# Separate terminal:
npm run verify:api -- http://localhost:5173 local
```

Then, only after confirming the credentials point to Neon **development**, run:

```sh
npm run test:db:neon
npm run db:sync:neon
npm run dev:neon
# Separate terminal:
npm run verify:api -- http://localhost:5173 local
```

Expect isolated integration/replay/rollback success and full published baseline parity (108 resources and seven rejected requests, including the two unpublished Measles paths). Full 110-resource database parity is deferred until public reuse and publication are approved. During Phase 7.6, prefer read-only parity before syncing an unchanged dev database; never sync private candidate files. After explicit release approval and deployment, run `npm run verify:api -- https://disease-outbreak-nu.vercel.app hosted` against the matching build. No commit, push or deployment without owner approval.

**Done when:** each accepted disease is searchable and displays validated observations with actual units, reporting periods, definitions and sources, clearly distinguishes missing and zero, passes regression and multi-mode verification, and has documented coverage/licensing limitations. Expand one disease at a time; no numerical disease-count target overrides source fitness.

## Phase 8 — Automated ingestion and operational monitoring (in progress)

Start with one already published source, **PHAC regional Measles**, proposed in the [Phase 8.1 source review](phase-8-source-review.md). Keep other sources on their existing manual workflows until each meets the same access, reuse and validation gates. Owner approval of the pilot precedes implementation.

### 8.1 — Source acquisition and automation feasibility review

- [x] Inventory existing official sources, acquisition methods, reporting cadence, reuse restrictions and automation feasibility; distinguish verified prior access from fresh access attempts.
- [x] Recommend the PHAC regional Measles pilot, document source inputs, unchanged/revision handling, known gaps and Phase 10 constraints.
- [x] Owner approved the PHAC pilot by requesting Phase 8.2; fresh runner access remains a Phase 8.2 verification gate.

### 8.2 — Automated source retrieval (complete)

- [x] Implement credential-free, allowlisted and bounded official retrieval for the PHAC data files, with ignored staged inputs, exact hashes, release metadata and consistent multi-file acquisition. See the [retrieval instructions](../data/raw/phac/measles/README.md#phase-82--automated-retrieval-staging-only).
- [x] Owner verified all eight fixture tests and live retrieval; first check was new with matching pinned hashes. Subsequent local check confirmed unchanged content and matching digest. The earlier assistant network failure did not modify accepted data. Scheduled runner access remains a future verification gate.
- [x] Owner confirmed lint rerun passed after correcting the single lock-handler missing error cause. Stop on access restrictions; retain manual fallback.

### 8.3 — Automated preparation and validation (complete)

- [x] Reuse existing PHAC adapter/contracts through a separate staged-input path; revalidate exact hashes, source/check metadata, reviewed schema, 2026 epidemiological-week bounds, cross-file totals and original counts. Reject missing/invalid values, stale releases, changed scope and 2027 rollover pending review. All candidates remain private; updated online terms/definitions require separate review before public release.
- [x] Compose and validate all 110 candidate snapshots/catalog against the current tracked release baseline, preserving WHO/CDC and other diseases. The retained original source yielded 13 Canadian observations, 108 identical published resources and only two changed Measles payloads; save baseline and candidate resource digests for later transactional verification. No database baseline checked in this phase.
- [x] Owner verified the eight new staged-preparation tests, existing retrieval/pinned tests and lint; repeat candidate preparation succeeded. See [staged preparation instructions](../data/raw/phac/measles/README.md#phase-83--automated-preparation-and-validation-private-only).

### 8.4 — Safe database synchronization (complete 2026-12-28)

At the Phase 8.4 checkpoint, the PHAC pilot used a separate local-only archive, not the published API tables. Neon development exercised the same transaction with synthetic source inputs. Phase 8.7 subsequently authorized real staged bytes in the isolated private development archive. The owner confirmed integration tests passed locally and on Neon development, the local baseline was reconciled and archived, and the restricted writer successfully replayed the pinned release without inserting duplicate observations.

- [x] Implement transactional import reuse, shared advisory lock and revision storage; add explicit baseline/version guards to prevent stale imports or partial publication from rolling back other datasets. Replay/unchanged and failure protection are covered by the owner-verified integration tests.
- [x] Choose durable private authorized archive/accepted-state storage; preserve historical revisions and document recovery of the complete publication independently of stale tracked files.
- [x] Owner verified the local and Neon development integration tests, staged preparation and existing database regression tests, lint and build.
- [x] Provision and verify the separate local ingestion role and actual local pinned-release replay. No production synchronization or real PHAC cloud archive was authorized at this checkpoint.

### 8.5 — Scheduled GitHub Actions (complete 2026-12-28)

- [x] Implement a manual dispatch and opt-in weekly PHAC publication-marker check after the usual Monday report. Use the tracked reviewed publication timestamp as the durable comparison baseline, existing bounded request checks, main-only execution, concurrency and job timeouts. A marker match is not an unchanged dataset and cannot advance the accepted archive. At this checkpoint, real staged observation files and the private accepted-state archive remained local; hosted full ingestion and private archive access required a storage/reuse review and explicit owner approval.
- [x] Add CI for formatting, lint, source/snapshot/application/API tests, production build, Python preparation and synthetic migration/import checks against a disposable PostgreSQL 17 service. No Neon or Vercel credentials, deployment, cache of restricted inputs, raw source artifact uploads or production write path. All checksum tests are enabled. Hosted CI #2 passed with all checksum tests enabled.
- [x] Owner verified five marker tests and eight retrieval tests locally.
- [x] Verified manual marker check and owner-confirmed weekly schedule activation. See the [GitHub Actions workflow guide](development.md#github-actions-phase-85).

### 8.6 — Monitoring, logging and failure handling (complete 2026-12-28)

- [x] Report PHAC check time, marker age, published cutoff, private revisions and categorized failures. Keep unobserved live cutoff and publication time null.
- [x] Document [monitoring, review and recovery](development.md#phac-monitoring-and-recovery-phase-86), including freshness limits and costs.
- [x] Verified monitoring fixtures, private revision tests and hosted Actions summary in CI #5 and manual PHAC run #3.

### 8.7 — Testing and production release

- [x] Add a partial-download timeout and replay test and document [release checks](development.md#phase-87-release-checks).
- [x] Confirm nine retrieval tests and 110-resource parity on Neon development.
- [x] Verify production tracker_api table-level read and write permissions on public.map_snapshots.
- [x] Verify 110-resource development parity with the restricted tracker_api login.
- [x] Review tracker_api memberships, elevated privileges, schema access, table and column grants and executable security-definer functions on both branches.
- [x] Check current live Measles periods for Canada, Ontario and Texas.
- [x] Verify all 110 hosted resources against the current build.
- [x] Review [PHAC reuse](../data/raw/phac/measles/README.md#reuse-review) for the personal tracker. Keep original archives private. Limit public output to accurate attributed aggregates and provenance.
- [x] Choose a private Neon archive for PHAC originals and revision history, separate from the public API.
- [x] Add the development archive bootstrap, append-only reviewed release history and isolated writer tests.
- [x] Verify the private archive and reviewed release ledger integration test locally and on Neon development (one pass each, owner-reported).
- [x] Initialize the persistent Neon development archive and ledger (owner confirmed 110 snapshots, both writers NOLOGIN and no public publication).
- [x] Verify effective permissions for both writers and the API with the [development role check](../database/verify-phac-development.sql). All 15 checks passed on Neon development.
- [x] Verify all four pinned local PHAC CSVs against the recorded sizes and SHA-256 hashes.
- [x] Implement a guarded backfill and byte-for-byte recovery check for the four pinned originals.
- [x] Confirm both publication tests locally and on Neon development and verify 4 files and 5,432 bytes in the private development archive (owner-reported).
- [x] Implement dedicated Neon development ingestion login setup, credential guard, permission verification and staged candidate sync commands.
- [x] Diagnose the initial Neon XX000 login setup failure and replace unsupported client-side SCRAM provisioning with disabled-role initialization and a verified branch-scoped Neon CLI password reset.
- [x] Verify the four revised credential tests (owner-reported).
- [x] Correct the restricted-login audit after the second setup reached verification with SQLSTATE 42501; use catalog OIDs without granting access to the publication schema.
- [x] Confirm restricted login verification without rotating the existing credential (owner-reported: all 15 checks, 110 snapshots and four original files).
- [x] Confirm pinned replay through the restricted development writer (owner-reported: unchanged, zero inserted observations and 110 snapshots).
- [x] Confirm the updated publication integration tests locally (two passes, owner-reported).
- [x] Confirm the updated Neon development publication integration tests (two passes on retry, owner-reported; initial connection interruption cause unconfirmed).
- [x] Implement a manual main-only development ingestion workflow with an environment-scoped restricted credential, ephemeral acquisition and durable same-byte replay verification.
- [x] Verify the updated hosted CI regression suite and first manual GitHub Actions development ingestion (CI #18 and private ingestion #1 passed; unchanged, zero inserts, 110 validated resources and no publication).
- [x] Verify a second fresh hosted dispatch against identical bytes (private ingestion #2: same source digest and accepted archive ID, zero inserts, 110 resources, no public publication).
- [x] Confirm the updated fresh-runner regression suite against disposable PostgreSQL in hosted CI #19.
- [x] Add safe connection preflight, publication-test stage and cleanup diagnostics for the repeated Neon transport failures; pin both Neon PHAC test launchers to development.
- [x] Confirm the updated publication regression suite against Neon development (owner reported success on retry after the December 29 CONNECTION_CLOSED interruption).
- [x] Transfer the Tuesday schedule to private development ingestion behind a new explicit opt-in variable; retain the metadata-only workflow for manual diagnostics and share the concurrency group.
- [x] Preserve the reporting-delay warning in full ingestion summaries with no additional source request.
- [x] Verify the eight monitoring tests and schedule-change CI in hosted CI #19 on `fb2e476`.
- [x] Owner confirmed `PHAC_DEVELOPMENT_INGESTION_ENABLED=true` on December 29, 2026.
- [ ] Verify the first scheduled private development ingestion. The first eligible slot is January 5, 2027 at 15:17 UTC. Check the source reporting year before accepting a rollover.
- [x] Add an isolated synthetic snapshot publication, replay, correction and rollback rehearsal.
- [x] Verify the synthetic publication rehearsal against disposable PostgreSQL in hosted CI #19.
- [x] Confirm the rehearsal passes on Neon development (owner reported both ingestion integration tests passed on December 29).
- [x] Implement a reusable preview publication transaction with atomic event tracking and restricted-role integration coverage.
- [x] Verify the restricted preview publisher against disposable PostgreSQL in hosted CI #19.
- [x] Verify the restricted preview publisher on Neon development (covered by the owner-confirmed ingestion integration suite).
- [x] Implement the digest-bound reviewed public projection and exercise it with the restricted preview publisher using synthetic releases.
- [x] Verify the four public projection tests and combined restricted preview integration tests in hosted CI #19.
- [x] Prepare guarded setup and read-only integrity verification for a separate development publication login without changing grants; allow ongoing private ingestion to audit either publication login state.
- [x] Confirm the expanded Neon development publisher permission and ledger test (owner screenshot: passed; temporary object cleanup confirmed).
- [x] Mitigate the separate backfill-test EPIPE during fixture seeding by batching the full snapshot fixture transactionally without weakening checks.
- [x] Confirm the revised publication integration suite locally and on Neon development (owner-reported passes for both after fixture batching).
- [x] Verify the expanded six credential tests and the new audit in hosted CI #21 on `46a1f94` (all jobs passed, including both publication integration tests).
- [x] Enable and independently verify the dedicated development publisher and existing ingestion writer (owner confirmed both verified with 15 permission checks and 110 snapshots).
- [x] Implement the read-only development publication plan and explicit owner-reviewed private publication command, rebuilding the selected projection from the durable accepted archive with both restricted logins.
- [x] Verify the four new review tests, updated local and Neon publication integration suites and read-only development plan (owner-reported passes).
- [x] Confirm hosted CI #22 for the reviewed development publication bridge (owner screenshot: all checks passed in 3 minutes 20 seconds on `eccfab2`).
- [x] Implement a read-only first production promotion plan from the verified development ledger, with a tracked baseline guard, exact bundle and snapshot digests, and independent selected aggregate scope and projection checks. No production connection or write command.
- [x] Verify the corrected disposable publication suite and live read-only development promotion plan (owner-reported passes after the test transaction adapter fix).
- [x] Confirm hosted CI #23 for the promotion-plan checkpoint, including five offline promotion-plan tests, the review-command tests and disposable publication integration.
- [x] Implement the manual first-release command and exercise the restricted serving views locally with synthetic reviewed data, rollback, concurrent replay and stale baseline rejection.
- [x] Confirm the extended publication suite on Neon development (owner-reported pass).
- [x] Confirm hosted CI #24 for `f7c848a`.
- [ ] Verify selection of an actual later official accepted candidate before requesting production access; review any reporting-year rollover, source changes and reuse terms. Reconcile the real production baseline, preserve prior revisions and exercise a restricted transactional production publication path on development before approving a live write.
- [ ] Verify successful, changed, unchanged, correction, rollover, partial/invalid source, timeout, overlapping run and stale baseline scenarios; run relevant owner tests and verify 110-resource parity and read-only API permissions.
- [ ] Request explicit owner approval for production synchronization and enabling unattended production publication; verify hosted parity and browser behavior before marking Phase 8 complete.

**Done when:** at least one suitable source is retrieved, validated and published on schedule without manual intervention after explicit production approval; replay is safe, a simulated failure leaves the last accepted snapshot available, and other sources can be added incrementally. Phase 10's historical views are not part of this implementation.

## Phase 9 — National disease expansion

The owner confirmed the 15-disease production release works on December 30, 2026. Data coverage and map visualization improvements remain open. Phase 8 release verification also remains open.

- [x] Review [shared national data sources](phase-9-source-review.md) and prepare a private 15-entry preview.
- [x] Add local West Nile coverage for US and Canadian reporting jurisdictions and five state-level Mexican respiratory series.
- [x] Prepare the selected expansion release and confirm the isolated Neon release test and live deployment with the owner.
- [ ] Complete source-specific reuse, reporting-period, coverage and attribution reviews for subsequent releases.
- [ ] Reconcile Phase 8 PHAC promotion assumptions with the expanded resource set before another publication.
- [ ] Extend scheduled retrieval only after validating each source's revision and failure behavior.

### Phase 9 follow-up TODO — Data coverage

Prioritize improving the existing 15 diseases before adding new catalog entries. Seek verified national and regional sources for the United States, Canada and Mexico, then extend coverage across the other continents wherever official reports are available.

- [x] Phase 9.1 local candidate adds ten US HHS regions per virus for other human coronaviruses, human metapneumovirus and parainfluenza. Verify local PostgreSQL replay before publication.
- [ ] Cholera and acute watery diarrhoea: broaden national and subnational coverage beyond the limited current reporting set; preserve the distinction between cholera and combined AWD reporting.
- [ ] Human bocavirus: investigate additional national and regional laboratory surveillance sources.
- [ ] Other human coronaviruses: fill verified gaps in other countries. Do not mix seasonal coronavirus detections with SARS-CoV-2.
- [ ] Rhinovirus: investigate Canadian and Mexican provincial/state reporting and US national/regional coverage. Keep combined rhinovirus/enterovirus measurements separately identified, not relabeled as rhinovirus-only detections.
- [ ] Parainfluenza and human metapneumovirus: extend national and regional coverage, especially in North America.
- [ ] RSV: investigate Mexican national and regional reports and other missing geographic coverage; keep detection counts distinct from test positivity.
- [ ] Mpox, rubella, West Nile virus and yellow fever: broaden national and regional coverage, including available sources outside North America. Prioritize the missing African yellow fever coverage.
- [ ] Audit all 15 diseases by continent and country, recording national coverage, regional coverage, reporting dates, source limitations and reasons for unavailable data.
- [ ] Evaluate COVID-19, malaria, tuberculosis, pertussis and polio after the existing disease coverage review. Keep annual series separate from current outbreak reporting.

### Phase 9 follow-up TODO — Map visualization

- [x] Recalibrate weekly and Mexican cumulative detection scales for other human coronaviruses, human metapneumovirus and parainfluenza in the local UI.
- [ ] Recalibrate the rhinovirus scale after reviewing combined measurements.
- [ ] Improve visibility and contrast for low positive RSV values without misleadingly exaggerating the underlying percentages.
- [ ] Review all 15 disease scales at national and regional zoom levels. Keep separate legends for incompatible metrics or periods, including weekly and cumulative detections.
- [ ] Make reported zero, low positive values, missing data and suppressed observations visually distinguishable. Never infer zero from absence of a report or assign national observations to subdivisions.
- [ ] Verify representative screenshots, map values, legend labels, location search and regional drill-down behavior across continents. Preserve the working live globe and existing three-disease baseline.

### Phase 9 follow-up TODO — Release verification

- [ ] Preserve original source values, exact reporting periods, definitions and provenance. Verify source reuse terms before publishing new extracts.
- [ ] Implement and validate improvements locally, then test snapshot generation, database import/replay and API parity in development against the current expanded baseline.
- [ ] Obtain owner approval for the next production data publication and verify the hosted maps after deployment.

**Done when:** verified coverage is broadened where available, remaining gaps are documented, and all 15 diseases have readable and truthful national and regional visualizations.

## Phase 10 — Historical timelines and charts

- [ ] Design date-range and reporting-period queries using the stored historical observations and revisions.
- [ ] Provide a reusable monthly timeline slider and location-specific time series with coverage indicators and explicit reporting gaps. Use source-supported monthly observations; keep weekly/cumulative streams distinct unless validated compatible monthly series are available. Update map colors, values, legends and details together when changing periods.
- [ ] Distinguish historical observations from latest observations and revision dates. Preserve the existing current-view selection policies until deliberately changed.
- [ ] Add indexed, bounded queries and lazy chart loading where required.

**Done when:** users can explore previous periods without treating absent measurements as zero or silently combining incompatible reporting periods.

## Phase 11 — Compatible comparisons

- [ ] Define which observations can be compared based on their units, case definitions, geographic coverage and periods.
- [ ] Introduce side-by-side comparisons with clearly labeled metrics and dates; consider bivariate visualization only if the meaning remains interpretable.
- [ ] Prevent or clearly explain unsupported comparisons. Do not rank locations by disease risk using incomparable surveillance measurements.

**Done when:** supported comparisons preserve their original measurement context and incompatible comparisons are identified rather than misrepresented.

## Phase 12 — Optional AI features

- [ ] Consider natural-language search and filtering after the data pipeline is reliable.
- [ ] Ground generated explanations in published surveillance records, definitions and source links. Keep generated text visibly distinct from validated measurements.
- [ ] Evaluate usefulness, reliability, privacy and cost before enabling any AI service. Keep conventional search available.

**Done when:** optional AI features demonstrably improve exploration without inventing observations or being required to use the globe.

## Working agreement

Follow the [project-wide formatting preference](../AGENTS.md) across all project work.

- Keep local static, local database and hosted production modes working until a deliberate migration changes that policy.
- Use Neon development for migration and import testing before production; keep secrets out of Git and all frontend variables. See the [database guide](../database/README.md).
- Run Prettier on all changed files, relevant tests, lint and the production build before proposing a code commit. For documentation-only changes, check formatting, links and the diff.
- Use small commits with descriptive conventional commit messages. Tell the project owner when a commit is ready or made; do not silently commit or push.
- Update milestone checklists and [project status](project-status.md) when completion criteria are met. Distinguish implemented behavior from planned or unverified behavior.
