# Phase 7.7 — Measles production release review

Review date: 2026-12-23 (America/Chicago). **Planning and release gate only; no approval to publish.**

The repository checkpoint is `79aa310` (Phase 7.6 verification). In the verified normal build, Influenza and Dengue have 108 published resources. The Measles candidate has 110 private resources, including 129 mapped national reported values for August 2026 (29 literal zeros). The candidate and original workbooks remain ignored. Phase 7.6's remaining individual confirmations are recorded in [the verification checklist](phase-7-verification.md). The current live deployment was not independently verified in this review.

## 1. Public reuse decision

The [WHO Immunization Data portal](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data) continues to list the monthly classification workbook, and its footer links to WHO's permissions and website terms. The portal link to the Excel file matches the original pinned source URL. The browser research tool could not retrieve the binary workbook again; the local copy and its previously verified checksum are retained without alteration.

- [WHO dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions), sections 1 and 3, grant public-health reuse subject to attribution to WHO and the countries supplying the data. Section 4 restricts modifications beyond minimal publication styling, and section 9 addresses third-party material. Section 5 restricts commercial promotion and misleading use.
- [WHO copyright and permissions](https://www.who.int/about/policies/publishing/copyright) describes licensing of materials in electronic database products and services and distinguishes explicitly licensed publications from other materials. The [website copyright notice](https://www.who.int/about/policies/copyright-notice) requires prior permission for substantial reproduction or uses outside its stated scope.
- These provisions favor public-health use, but no source-specific authorization for our particular workbook's derived map/detail JSON, selection, database/API distribution or static bundling has been established. The app preserves the source numerical values and dates; the transformation into application records is still not the original workbook. The project MIT license does not grant data rights.

Keep `reuseReview.publicRedistributionCleared: false` and `localOnly: true` until a documented basis for the proposed distribution has been reviewed and explicitly accepted. The owner previously approved local development only and chose not to contact WHO at that stage. No inquiry, authorization request or new publication was made during this review.

Options: establish and document a sufficient source-specific reuse basis (including exact scope of permitted redistribution and attribution), or defer this dataset's public release and evaluate a source with explicit suitable terms. A link to the official source is a separate option, not a replacement for a verified Measles dataset or a claim that the published app provides Measles surveillance.

## 2. Release prerequisites (not yet approved)

- [ ] Record any outstanding Phase 7.6 confirmations, the current live deployment commit and current public API parity.
- [ ] Resolve the reuse gate, including whether private archive/history, selected rows, detail fields, source extracts, public API responses and static assets are separately permitted. Publish only the expressly cleared scope; never assume raw artifacts may be committed.
- [ ] Owner approves the common-month/coverage policy and attribution, qualified zeros, original count/period preservation and national-only scope for public use.
- [ ] Prepare a release candidate through the existing snapshot/catalog builder; update the private-only validation and loading tests only to reflect actual cleared scope. Verify the same 107 non-catalog baseline payloads remain unchanged and the public resource set is exactly 110 if the accepted scope matches the private candidate.
- [ ] Verify generated static assets, catalog, API authorization, local PostgreSQL import/replay/rollback and Neon development parity with the cleared candidate. Confirm the same reporting dates/values, nearby subdivisions unavailable, and source/attribution details in all supported modes. Re-run lint, full tests, build and loading-budget checks; record known exceptions and new results separately. Do not run production sync until owner approves.

## 3. Coordinated release (after prerequisites and explicit approval)

1. Identify the exact matching pre-release frontend deployment and database snapshot set. Record the current public API parity and active deployment version. Confirm the intended Neon production branch and read-only API role without exposing credentials. Verify a recoverable backup/restore point and test rollback in development.
2. Confirm the deployed frontend can handle the Measles adapter before introducing a catalog entry for it. If not already deployed, release and verify an adapter-compatible frontend against the old two-disease catalog first. Do not advertise Measles before its resources and compatible visualization are available.
3. Use the existing transactional database sync with the reviewed release builder (not the private candidate folder). It writes all resources and replaces obsolete snapshot paths as one transaction; it must not alter the API role. Publish a matching static build if cleared. Verify the intended production deployment and catalog version match, not merely a successful build.
4. With the matching approved release checkout, run the existing read-only API verifier against the production domain. Expect 110 resources and the original five invalid request rejections if scope stays unchanged. Verify Measles name/alias search, country totals, reporting month, zero vs missing, national geography, source details, lazy loading, error/retry, and Influenza/Dengue switching. Confirm the API role remains read-only and no raw acquisition files or credentials are publicly exposed.

Rollback: if the post-release checks fail, restore the prior reviewed 108-resource snapshot set and its compatible frontend; verify both again. The importer removes obsolete **snapshot** paths but retains observation revisions, so hiding a catalog entry or re-syncing the old set is not a data-erasure procedure. If reuse is withdrawn or scope was exceeded, separately plan authorized removal of affected observations, assets, caches and any retained copies. Do not commit source data, push, sync production, or deploy without explicit owner approval.

## Status

- [x] Re-review sources, publication boundary, baseline and release order.
- [ ] Establish and approve redistribution scope.
- [ ] Prepare authorized public candidate and complete development verification.
- [ ] Owner approves coordinated production release and rollback plan.
- [ ] Execute and record live verification.

Phase 7.7 is open at the public reuse gate. No source values, source files, runtime application, published resources, database or deployment were modified during this review.
