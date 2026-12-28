# PHAC regional measles acquisition review

Acquired and reviewed December 24, 2026 (local date). Phase 7.8.7 source evaluation; selected metric approved for local preparation; public integration remains pending.

## Official source and reproducibility

- [Public Health Agency of Canada — Measles and rubella weekly monitoring report](https://health-infobase.canada.ca/measles-rubella/).
- [Dashboard data loader](https://health-infobase.canada.ca/src/js/measles-rubella/data-loader.js) explicitly references the four CSV files below. The archived page, loader, map and table scripts are evidence for source interpretation, not application assets. Search-indexed text mixes stale placeholders and report dates; do not extract counts from those placeholders.

All four CSV files were retrieved twice on December 24 and matched byte-for-byte. Original files and the repeat downloads are stored in the Git-ignored `downloads/2026-12-24/` directory. The acquired source snapshot is from the December 21 update, not the download date. Vite denies the raw archive path. No HTTP response headers were retained.

Base CSV URL: https://health-infobase.canada.ca/src/data/measles-rubella/

| File                          | SHA-256                                                            |
| ----------------------------- | ------------------------------------------------------------------ |
| `geographic_distribution.csv` | `48504e5a02c5773fbd71e05b3bdcf3bed0f8bdb395464e33692710aef46aac1c` |
| `global_variables.csv`        | `e4798d00d8b37ac0767b52713fabd0e392f6615c9f298cf06f85e21e38a06817` |
| `updateDate.csv`              | `80d1aa83e92f98279e892d51074eafa42619cbd93bafac72df4d0e46b5b1b502` |
| `figure2A-EpiCurvePT.csv`     | `e166634ebcbcb0e8400ab5fdd10d8bf8d0a0cea81d2924d5fb53aba234338854` |

Supporting file SHA-256: `page.html` 46934be7ed31bd7f883c246691b19611f8ed77eeb97f8fd831958304e183ebcf; `data-loader.js` ba84a9a6d921db60369ebe7902e67984dbab1da92241b61c79e7a9222494644a; `map.js` 383c980bec1740410b614808536e83c1f61fd15ba29aa2619826d58b21b5cefa; `table.js` a7d1403cd7ae3880b448fafa3a39c4cff4b6ee87dc2960fc47cb6a53e0d59284. These four supporting files were retrieved once.

## Observations and scope

- Geographic CSV columns: `pruid`, `pt_name`, `num_new_cases`, `num_cases`, `last_onset_epi_week`. It has 13 unique province/territory rows plus a separate international visitor row (code 82). Use the literal `num_cases` totals only for an initial regional view; no summing regional records to derive a national observation.
- Current reporting period: epidemiological weeks 1–49 of 2026, January 4–December 12, attributed by rash onset or the source-described alternative date when onset is unavailable. The update metadata says December 21 at 15:00 (timezone not specified). Cases in January 1–3 belong to the prior epidemiological year. Revisions and reporting delays are possible.
- Provincial/territorial totals include 1,130 reports (eight positive rows and five literal zeros); the two separately published international visitor cases reconcile to PHAC's overall 1,132 reports. The source gives 1,051 confirmed and 81 probable nationally, but the regional CSV does not separate classifications. Do not label regional totals confirmed-only. PHAC notes probable-case reporting is not systematic across jurisdictions. Quebec's source footnote includes some temporarily residing individuals; do not label these counts exclusively Canadian-resident.
- The weekly companion contains observations for weeks 1–49 and a TOTAL row. Every regional sum over those 49 populated weeks matches its original geographic total and corresponding companion TOTAL row. Future weeks 50–53 have blank regional values; do not interpret blanks as zeros, or add the TOTAL row to weekly counts. The national companion total excludes the two international visitors. The weekly CSV is reconciliation evidence, not a second series to serve initially.
- All 13 source jurisdictions have matching existing geographic shapes. Quebec/Québec requires explicit name reconciliation; map by PRUID and verify names against the existing ISO subdivision identifiers. No visitor polygon, historical backfill or substitute zero.
- Suggested browser examples for this exact snapshot: Manitoba 680, Alberta 312, Ontario 38, Quebec 34, Yukon 0. WHO national Canada (August 2026) remains unchanged. The CDC US counts remain unchanged.

## Reuse review

The dashboard footer links directly to [Canada.ca terms and conditions](https://www.canada.ca/en/transparency/terms.html). Those terms allow accurate noncommercial reproduction of government materials, subject to exceptions, crediting the full original title/author and linking to the source, and restrict commercial redistribution without permission where not otherwise authorized. The [PHAC Health Infobase Open Government record](https://open.canada.ca/data/dataset/32570fdc-6d31-45cd-8e1d-5d9e0af8e268) identifies the portal under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada/). That licence allows broad reuse of covered information with attribution, without endorsement, and excludes certain third-party rights. No dataset-specific OGL declaration was found for these exact CSVs. The direct dashboard terms are the more conservative basis for the existing personal/noncommercial tracker. Proposed publication only of original aggregate count values and necessary provenance, not the raw dashboard code, branding, or full archive. Retain title, PHAC attribution, source link, date, scope and caveats. Reassess if use becomes commercial or the source indicates different terms. No separate authorization or endorsement is claimed.

## Selected local preparation scope

Use a distinct PHAC count metric for reported confirmed and probable measles cases, epidemiological year-to-date through December 12, 2026, with its own clearly identified legend and reporting note. Do not present this as the same metric as CDC confirmed US-resident year-to-date cases or WHO provisional monthly country counts. Retain the national WHO and CDC regional values and scales, showing the additional PHAC scale only when Canadian subdivisions are visible. Maintain source-level selection and reporting details. Begin with the 13 source-reported regional totals; the separate visitor count is reconciliation evidence, not part of any province or territory. Keep the raw files private. The local preparation adapter is now implemented. Run `npm run prepare:phac-measles` to verify the pinned artifact hashes, validate source counts and weekly reconciliation, and write the ignored `downloads/prepared/phac-measles-local.json` bundle. The candidate contains the 13 distinct regional observations; the visitor count is reconciliation evidence only. No published snapshots, database or deployment changes. The private candidate and visualization are implemented. Run `npm run prepare:phac-measles-maps` and use its printed run ID with `MEASLES_CANDIDATE_SOURCE=phac MEASLES_CANDIDATE_ID=... npm run dev:measles`. The candidate preserves the current WHO and CDC observations, adds only the 13 PHAC regional reports, and uses a distinct green regional legend. Focused tests and lint passed; browser verification and public release remain pending.

## Selected release preparation (2026-12-28)

Owner confirmed the Canadian browser preview and revised color scales. Prepared a digest-pinned release extract of the 13 original jurisdiction rows, with separate PHAC metric and source attribution, after regenerating the private bundle and checking all eight original artifact hashes. `npm run prepare:phac-measles-release` regenerates the selected extract; `npm run prepare:maps` regenerates the normal 110-resource snapshot set. The prior reviewed noncommercial reproduction basis and its limitations remain as documented above. The original archive and private bundle remain ignored. Production approval, external publication and Neon synchronization are separate and pending.

## Phase 8.2 — Automated retrieval (staging only)

The owner approved PHAC regional Measles as the ingestion pilot. Run these commands from the repository root:

```sh
npm run test:retrieve:phac-measles
npm run lint
npm run retrieve:phac-measles
npm run retrieve:phac-measles
```

Expect eight fixture tests to pass and lint to report no errors. On a first successful retrieval the status is `new`; a subsequent identical source set reports `unchanged` with the same `contentDigest`. If the source changes between calls, expect `changed` with a new digest instead. The command compares against the last **successful staged check**, not the latest accepted database snapshot. `matchesPinnedRelease` separately compares the four original file hashes to the December 24 pinned provenance; it may be false when a new official release is available. A new hash does not authorize publication.

The command uses the exact four official CSV URLs documented above; it does not request the dashboard scripts. Requests are credential-free, reject redirects and access restrictions, handle one bounded retry for transient network/server failures, and check HTTP content type, byte limits (1 KiB for the marker, 256 KiB per other file) and CSV envelope/metadata. It reads the source update marker both before and after the other files and rejects a mixed acquisition. Source update is preserved as supplied, with unspecified timezone; the observation cutoff is read from the official globals CSV. Matching markers and structural checks alone are not sufficient for data acceptance; count/period/definition reconciliation and year rollover acceptance belong to Phase 8.3.

Successful retrieval writes only under the existing Git-ignored and Vite-denied directory:

```text
data/raw/phac/measles/downloads/staged/
  latest-check.json
  <contentDigest>/
    updateDate.csv
    geographic_distribution.csv
    global_variables.csv
    figure2A-EpiCurvePT.csv
    manifest.json
```

The archive manifest contains source URLs, exact SHA-256 and byte counts, first retrieval time, source metadata and the existing noncommercial reuse review boundary. It is marked `staged_unvalidated` and `localOnly`. Original bytes are never reformatted or overwritten. The latest-check record updates after successful staging, including unchanged checks; failure exits nonzero without replacing it or the previous archives. No secrets or raw rows are printed. A local `.retrieve-lock` directory prevents concurrent runs; only remove a leftover empty lock after verifying that no retrieval process is active. Do not delete historical archives to clear the lock. Staging is local, not a durable CI/production retention solution.

A live attempt in the assistant environment failed at the first CSV with a network error; no staged manifest/check was written. A separate manual isolated replay using retained December 24 source bytes produced a new staged digest with matching pinned hashes and week 49; its temporary archive was removed. This replay did not exercise the official network endpoints. If the owner terminal cannot reach the official files, stop and retain the published release. The existing manual acquisition notes remain the fallback; never bypass access restrictions or use an unofficial mirror. A missing or invalid download is not reported as zero.

Do not run `prepare:phac-measles-release`, map generation or database sync to process these files. The existing December 2026 pinned preparation/release paths and accepted provenance are unchanged. Phase 8.3 will introduce a separately validated staged-input path after owner verification.

## Phase 8.3 — Automated preparation and validation (private only)

After the successful Phase 8.2 retrieval, run:

```sh
npm run prepare:staged-phac-measles
npm run prepare:staged-phac-measles
npm run test:staged-phac-measles
npm run test:retrieve:phac-measles
npm run test:phac-measles
npm run test:phac-measles-release
npm run lint
```

Expect eight new tests, eight retrieval tests, five pinned adapter/candidate tests, three pinned-release tests and lint to pass. On the existing December 21 release, preparation returns 110 candidate resources, 108 unchanged published resources (the catalog is also identical), only the Measles map/detail changed, 135 unchanged national WHO and 52 unchanged CDC regional rows, 13 PHAC regional rows, five explicit zeros, 1,130 regional reports, two separate visitors and 1,132 overall. A repeat preparation of the same staged bytes and baseline returns `status: "unchanged"` with the same candidate ID. The assistant already prepared the current private candidate, so the first owner invocation may be unchanged as well. A later accepted-for-private-preparation source may contain different original counts but must still pass all reconciliation and scope checks.

The command reopens only the latest successful retrieval's archive, verifies metadata, exact original file hashes and content digest, derives dates from the source and reuses the existing PHAC validation logic. The reviewed global-variable schema and field descriptions contain no observation values; changes require explicit review. The supported 2026 epidemiological year runs from January 4 through January 2, 2027 (week 52); other reporting years, older cutoffs, conflicting same-marker data relative to the pinned current release, missing/suppressed counts, discrepancies or changed source scope fail closed. Provisional corrections with a newer source update and unchanged cutoff may be staged as distinct candidate revisions. The four data files cannot prove whether the online terms or methodology changed independently of CSV metadata: publication therefore remains separately gated on review. No fabricated missing reports or monthly regional series.

The private output is staged atomically under the existing ignored and Vite-denied `downloads/validated/<candidate-id>/` directory:

- `LOCAL-ONLY.json`: original four input artifact hashes, source/release metadata, baseline/candidate resource digests, bundle digest, diagnostics and scope.
- `phac-bundle.json`: validated private PHAC observation bundle.
- `maps/`: complete locally composed 110-resource candidate including the validated catalog; unrelated data matches the current tracked publication.

The manifest is keyed by the source-derived bundle and complete baseline/candidate identities, never by the latest check timestamp. An existing candidate is reverified and not overwritten. A failed validation leaves earlier private candidates and the published release intact. The baseline is the tracked, locally validated release, not a live database inspection; Phase 8.4 must establish accepted-state/version guards before syncing anything. Do not copy this directory into the tracked map tree or import it with `db:sync`; it is not a publication-approved extract or a historical monthly timeline. Existing pinned preparation, release, snapshots and source provenance are unchanged.
