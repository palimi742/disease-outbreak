# Phase 7.7 — Measles production release review

Review date: 2026-12-23 (America/Chicago). **National Measles release verified by the owner on 2026-12-24.**

The repository checkpoint is `79aa310` (Phase 7.6 verification). In the verified normal build, Influenza and Dengue have 108 published resources. The Measles candidate has 110 private resources, including 129 mapped national reported values for August 2026 (29 literal zeros). The candidate and original workbooks remain ignored. Phase 7.6's remaining individual confirmations are recorded in [the verification checklist](phase-7-verification.md). The current live deployment was not independently verified in this review.

## 1. Public reuse decision

The [WHO Immunization Data portal](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data) continues to list the monthly classification workbook, and its footer links to WHO's permissions and website terms. The portal link to the Excel file matches the original pinned source URL. The browser research tool could not retrieve the binary workbook again; the local copy and its previously verified checksum are retained without alteration.

- [WHO dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions), sections 1 and 3, grant public-health reuse subject to attribution to WHO and the countries supplying the data. Section 4 restricts modifications beyond minimal publication styling, and section 9 addresses third-party material. Section 5 restricts commercial promotion and misleading use.
- [WHO copyright and permissions](https://www.who.int/about/policies/publishing/copyright) describes licensing of materials in electronic database products and services and distinguishes explicitly licensed publications from other materials. The [website copyright notice](https://www.who.int/about/policies/copyright-notice) requires prior permission for substantial reproduction or uses outside its stated scope.
- These provisions favor public-health use, but no source-specific authorization for our particular workbook's derived map/detail JSON, selection, database/API distribution or static bundling has been established. The app preserves the source numerical values and dates; the transformation into application records is still not the original workbook. The project MIT license does not grant data rights.

### Follow-up verification (2026-12-24)

- Rechecked the exact portal listing, its download link and both footer policy links. The online research tool could not open the binary, but both original local workbooks' stored disclaimer text and the supporting presentation were inspected again without changing the files. All three explicitly anticipate quotation of provisional numbers with dated source attribution. This is positive source-specific evidence for quoting unchanged counts; the inspected notices do not explicitly license redistribution of converted datasets through static assets or an API.
- WHO's [general dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) distinguish permitted extraction and public-health display (section 1) from modifications needing authorization (section 4). The proposed presentation of the unchanged figures has a plausible extraction basis; the existing candidate also selects records, restructures fields and exposes derived resources. The boundary is not explicitly resolved by the source notice.
- The separate [data.who.int dataset terms](https://data.who.int/about/data/terms-and-conditions) explicitly grant CC BY 4.0 by default, with additional conditions, for datasets provided through that service. No evidence was found that these more permissive terms apply to this exact monthly workbook from the Immunization Data Portal, so do not transfer that license to it. Third-party examples of processing the same workbook do not establish authorization either.
- Conclusion: dated quotation and public-health extraction are supported by the published evidence, but the precise scope of our proposed redistribution remains uncertain. This is not a finding that displaying the figures is prohibited. Retain the private-only gate for the current architecture; obtain scope clarification or agree on another source before public release. No inquiry was submitted.

Keep `reuseReview.publicRedistributionCleared: false` and `localOnly: true` until a documented basis for the proposed distribution has been reviewed and explicitly accepted. The owner previously approved local development only and chose not to contact WHO at that stage. No inquiry, authorization request or new publication was made during this review.

Options: establish and document a sufficient source-specific reuse basis (including exact scope of permitted redistribution and attribution), or defer this dataset's public release and evaluate a source with explicit suitable terms. A link to the official source is a separate option, not a replacement for a verified Measles dataset or a claim that the published app provides Measles surveillance.

### Owner decision (2026-12-24)

The owner elected to retain WHO as the global source and proceed on the interpretation that faithful extraction and display of original reported observations for public health purposes are covered by section 1. The owner reported being advised that this use is acceptable; no written WHO authorization or independently verified resolution of section 4 was supplied. This is an owner-accepted interpretation, not a claim of explicit WHO approval or a new license. Do not represent it as such in source metadata or user-facing notices.

Limit the proposed release to the existing national, common-month reported counts and necessary source/period/attribution metadata. Keep original workbooks and historical archives private. Preserve every displayed count and geographic/time scope, disclose provisional reporting and distinguish literal zeros from missing data. Retain the private candidate unchanged until a separately reviewed release candidate is prepared. Verify the intended approved scope and baseline before making any database or deployment changes. No inquiry was sent.

## 2. Release prerequisites (local preparation next)

- [ ] Record any outstanding Phase 7.6 confirmations, the current live deployment commit and current public API parity.
- [x] Record the owner-accepted extraction interpretation and restrict the proposed public scope to selected observations and necessary attribution. Written WHO authorization has not been established; do not include private archives or raw artifacts.
- [ ] Owner approves the common-month/coverage policy and attribution, qualified zeros, original count/period preservation and national-only scope for public use.
- [x] Prepare the separate local release candidate via the same snapshot/catalog/import path. Generation emitted 110 resources; Git shows no changed non-catalog baseline payloads. Added verification tests; the owner has not yet run them.
- [ ] Verify generated static assets, catalog, API authorization, local PostgreSQL import/replay/rollback and Neon development parity with the cleared candidate. Confirm the same reporting dates/values, nearby subdivisions unavailable, and source/attribution details in all supported modes. Re-run lint, full tests, build and loading-budget checks; record known exceptions and new results separately. Do not run production sync until owner approves.

### Local release verification (owner runs)

The separate `npm run prepare:measles-release` command checks the pinned source artifacts and generates `src/data/surveillance/measles.json`, containing 135 country rows for the selected onset month only. It records the source hash and row locators, keeps only the source country/code/year/month/total cells, and excludes the raw workbook, other disease/classification counts and the historical archive. The normal build reads the selected extract, not the private directory. A release-specific ingestion run ID distinguishes this subset from the never-imported private archive. The normal local catalog now includes all three diseases. The original local-only provenance and preview builder remain private.

Recommended commands:

```sh
npm run prepare:measles-release
npm run build
npm run lint
node --test scripts/tests/*/*.test.js backend/*.test.js
npm run test:mexico
```

Expect 135 selected rows, 129 mapped reports, 29 mapped zeros, August 1–31, 2026, 110 generated resources, all newly added tests passing and only the previously documented Alberta checksum failure and Vite chunk-size warning (if still present). Verify the static build with `npm run preview`: three diseases, Measles and Rubeola search, USA 700, Canada 4, Chile 0, missing countries/regions gray, national selection and source details. No private preview label in normal mode. Check the two existing diseases and lazy detail requests.

Next, verify the isolated local PostgreSQL test with `npm run test:db`. It checks import, replay, the 108-resource snapshot rollback and 110-resource re-publication. Stop at the local verification checkpoint before any database sync outside the isolated test; confirm the target branch before Neon development testing/sync. Do not push this release checkout before frontend compatibility and release order are reviewed.

## 3. Coordinated release (after prerequisites and explicit approval)

1. Identify the exact matching pre-release frontend deployment and database snapshot set. Record the current public API parity and active deployment version. Confirm the intended Neon production branch and read-only API role without exposing credentials. Verify a recoverable backup/restore point and test rollback in development.
2. Confirm the deployed frontend can handle the Measles adapter before introducing a catalog entry for it. If not already deployed, release and verify an adapter-compatible frontend against the old two-disease catalog first. Do not advertise Measles before its resources and compatible visualization are available.
3. Use the existing transactional database sync with the reviewed release builder (not the private candidate folder). It writes all resources and replaces obsolete snapshot paths as one transaction; it must not alter the API role. Publish a matching static build if cleared. Verify the intended production deployment and catalog version match, not merely a successful build.
4. With the matching approved release checkout, run the existing read-only API verifier against the production domain. Expect 110 resources and the original five invalid request rejections if scope stays unchanged. Verify Measles name/alias search, country totals, reporting month, zero vs missing, national geography, source details, lazy loading, error/retry, and Influenza/Dengue switching. Confirm the API role remains read-only and no raw acquisition files or credentials are publicly exposed.

Rollback: if the post-release checks fail, restore the prior reviewed 108-resource snapshot set and its compatible frontend; verify both again. The importer removes obsolete **snapshot** paths but retains observation revisions, so hiding a catalog entry or re-syncing the old set is not a data-erasure procedure. If reuse is withdrawn or scope was exceeded, separately plan authorized removal of affected observations, assets, caches and any retained copies. Do not commit source data, push, sync production, or deploy without explicit owner approval.

## Development verification (2026-12-24)

- Owner verified the production catalog returns only Dengue and Influenza using a direct GET; the Measles entry is not yet served.
- Owner confirmed both local Neon connection settings target the development branch. The first isolated database test encountered a connection timeout before the import; the retry passed. Development synchronization reported 135 inserted observations and 110 snapshots.
- Owner confirmed the 110-resource local API parity check and browser checklist passed in Neon-backed development mode (including all three diseases and the national US/Canada observations). These are owner-reported results; production synchronization and full live verification remain pending.
- The production target, active compatible deployment and recoverable restore point must be confirmed before the production sync. Keep the CDC regional candidate excluded.

## Production release (2026-12-24)

- Owner explicitly approved national-only publication and confirmed Neon production branch and nonzero recovery history. Vercel screenshots show commit `5c8d1f5` is Ready and Current (Production), so no additional frontend deployment was needed.
- Owner used separate ignored production credentials and reported successful transactional sync: 135 inserted observations, 110 snapshots. CDC regional candidate resources were not included.
- Owner reported successful hosted API verification of 110 catalog/map/detail resources and five rejected requests, and confirmed the five live browser checks: Measles search, USA 700, Canada 4, Chile zero, and Influenza/Dengue switching.
- The public domain is [Outbreak Tracker](https://disease-outbreak-nu.vercel.app). Verification results are owner-reported, not independently rerun by the assistant. The existing read-only role was not changed by sync; its permissions have not been independently re-audited for this release. The isolated development test exercised baseline rollback and republication. The original raw WHO archives and CDC candidate remain private.

## Status

- [x] Re-review sources, publication boundary, baseline and release order.
- [x] Record the owner decision and its limitations; keep private archive and raw workbooks outside release.
- [x] Prepare the local 110-resource release candidate.
- [x] Owner-confirmed Neon development integration, API parity and browser verification.
- [x] Owner approves coordinated production release; confirms production target and recovery history.
- [x] Owner executes and confirms hosted parity and live checklist.

Phase 7.7 is complete for national Measles on the owner-confirmed release checklist. Retain the verification limitations above and the source reuse decision; regional publication remains a separate Phase 7.8 release.
