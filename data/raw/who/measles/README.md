# WHO provisional monthly measles data — Phase 7.2

Review date: 2026-12-23 (America/Chicago). **Approved for private local preparation only; public reuse pending; not published.**

## Official source and access

[WHO Immunization Data Portal](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data) lists the country/month/year/final-classification workbook for monthly or weekly reporting Member States since 2012. The same page links the supporting reported cases and incidence workbook and a monthly analytical presentation.

- [Classification workbook](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/404-table-web-epi-curve-data.xlsx) — primary candidate.
- [Cases and incidence workbook](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/403-table-web-reporting-data.xlsx) — supporting definitions, coverage and reconciliation candidate.
- [Global monthly update](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/global-mr-update.pptx) — supporting release and reporting context.
- [WHO monthly surveillance methodology](https://www.who.int/teams/immunization-vaccines-and-biologicals/Immunization-data-and-decision-making/surveillance/monitoring/provisional-monthly-measles-and-rubella-data) and [surveillance standards](https://www.who.int/emergencies/outbreak-toolkit/disease-outbreak-toolboxes/measles-outbreak-toolbox).

The portal links were verified on the review date. Shell curl failed with code 6 (host resolution); the web research tool could not open the three binary downloads. A browser attempt at the primary workbook returned ERR_BLOCKED_BY_CLIENT, with no observed download. The owner subsequently downloaded the original classification workbook successfully using Terminal on December 23. The owner subsequently acquired both supporting files on December 23 as well. At approximately 16:14 local time the owner successfully re-downloaded all three artifacts into `downloads/2026-12-23/recheck/`. Each was byte-for-byte identical to its original; the assistant independently confirmed all three comparisons and SHA-256 digests.

## Local acquisition

Run in the repository root in the owner's Terminal. Keep original bytes in
the ignored downloads directory, separate from prepared surveillance data.
Use a new dated directory if retrieving on another day; do not overwrite a previously retained release.

```sh
(
  set -e
  dir="data/raw/who/measles/downloads/$(date +%F)"
  mkdir -p "$dir"
  base="https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella"
  for name in 404-table-web-epi-curve-data.xlsx 403-table-web-reporting-data.xlsx global-mr-update.pptx; do
    if [ -e "$dir/$name" ]; then
      echo "Existing artifact: $dir/$name — refusing to overwrite" >&2
      exit 1
    fi
    curl -fL --retry 2 --max-time 120 --show-error \
      --dump-header "$dir/$name.headers" \
      -o "$dir/$name.part" "$base/$name"
    unzip -tq "$dir/$name.part"
    mv "$dir/$name.part" "$dir/$name"
    file "$dir/$name"
    shasum -a 256 "$dir/$name"
  done
)
```

Expect valid Office Open XML ZIP containers, no ZIP integrity errors and a SHA-256 digest for each original file. Integrity alone does not validate the expected workbook sheets or contents. If Terminal cannot download, use the official portal manually and save the original, unedited files in the same dated directory. Report the actual retrieval date and any failures. Do not commit the downloads or their derivatives until reuse clearance is established. A repeat download into a separate directory should be compared by SHA-256 and release metadata; a different hash may represent a new release, not necessarily an error.

## Definitions and limitations

The monthly methodology documents underascertainment and a reporting lag of roughly one to two months. The newest month is not automatically suitable for display. The surveillance standards distinguish laboratory-confirmed, epidemiologically linked, clinically compatible and discarded classifications. The acquired workbooks document the classification columns; see the inspection and reconciliation below. The separate [annual JRF definition](https://immunizationdata.who.int/global/wiise-detail-page/measles-reported-cases-and-incidence?DISEASE=MEASLES) excludes clinical-only cases from totals in elimination settings; do not assume that the monthly export applies the same rule.

Prefer the unmodified WHO provisional measles total, labeled **Provisional reported measles cases**, with its composition and pending-case limitation (see companion findings). Do not describe it as laboratory-confirmed or definitively confirmed. Never add rubella, suspected, discarded or overlapping total rows. The supporting WHO update identifies onset as the month basis and the reporting workbook is dated December 8, 2026; retain both the observation month and release date. A blank, absent row, suppressed cell, or default-filled spreadsheet zero is not evidence of a reported zero.

## Primary workbook inspection (2026-12-23)

- Original: `downloads/2026-12-23/404-table-web-epi-curve-data.xlsx` (ignored; do not commit). Size: 1,415,617 bytes. SHA-256: `35277793404c65d12b6e835c35934d37742b9e06383d80787958003c27fc83ae`. ZIP integrity and Excel file type verified; read the stored Office XML without executing formulas or updating external links. The owner retrieved the file at approximately 15:50 local time. The repeat download matched exactly (see acquisition notes); original HTTP headers were not captured.
- Sheets: `Read Me` (disclaimer, case definitions, release marker `2026-12`) and `WEB` (25,376 data rows, 15 populated header columns A–O). File modification metadata is December 9, 2026; that does not establish the surveillance cutoff day. The workbook contains legacy external references and broken named ranges; an old cached external date is not reliable release evidence. Data sheet cells contain stored values, not formulas.
- Columns: Region, Country, ISO3, Year, Month, Measles suspect, Measles clinical, Measles epi-linked, Measles lab-confirmed, Measles total, Rubella clinical, Rubella epi-linked, Rubella lab-confirmed, Rubella Total, Discarded (header line breaks normalized for this description). Some counts and dates are stored as text. No patient-level data, report-date field, row-level revision field or separate suppression indicator was identified in the table.
- The workbook defines measles total as clinical plus epidemiologically linked plus laboratory-confirmed cases; all 25,227 rows with all four values reconcile exactly, including negative historical classifications. Do not relabel the total as laboratory-confirmed or import it under a generic confirmed definition without approval. All 1,440 rows for 2026 have nonnegative, complete measles classification counts and matching totals. The source marks the entire dataset provisional. The workbook requests date-specific attribution for quoted data; this does not independently clear transforming and republishing it.
- Scope: country-month rows span 2012–2026 (23,936 before 2026), 193 distinct ISO3 codes across all six WHO regions, no duplicate ISO3/year/month keys, and no source codes absent from the existing country-code lookup. 165 of the 193 have a corresponding country geometry in the current 110m world dataset, and 28 do not. North American national associations are represented by their country IDs; subdivisions are not independently observed. 177 distinct source codes occur in 2026, of which 157 match country geometry; this is not a claim of complete or simultaneous reporting.
- All years combined: 149 measles-total cells are absent, 9,691 contain literal zero, and six contain negative values. Fourteen historical rows have a negative count in at least one classification/count field; none in 2026. Negative values may be corrections or errors; confirm source semantics and quarantine from nonnegative observation publication, without deleting or modifying original history. No inference that absent rows are zero. The present zero totals reconcile with explicit zero classifications in 2026; whether these represent formal zero reporting rather than default-coded or incomplete classification remains to be confirmed.
- Monthly diagnostic coverage (national rows only, not a completeness guarantee). All listed 2026 country-month rows have a numeric total; absent counts use the 193 all-time source-country codes as a diagnostic denominator, not the WHO Member State count. Mapped counts refer to country geometry matches including North American national IDs.

| 2026 month | Country rows | Positive totals | Literal zero totals | Absent vs. 193 | Mapped country rows |
| ---------- | -----------: | --------------: | ------------------: | -------------: | ------------------: |
| January    |          145 |             104 |                  41 |             48 |                 139 |
| February   |          145 |             104 |                  41 |             48 |                 139 |
| March      |          145 |             108 |                  37 |             48 |                 139 |
| April      |          147 |             117 |                  30 |             46 |                 141 |
| May        |          145 |             108 |                  37 |             48 |                 138 |
| June       |          139 |             107 |                  32 |             54 |                 133 |
| July       |          136 |             105 |                  31 |             57 |                 131 |
| August     |          135 |             103 |                  32 |             58 |                 129 |
| September  |          125 |              96 |                  29 |             68 |                 120 |
| October    |          126 |              81 |                  45 |             67 |                 111 |
| November   |           50 |              33 |                  17 |            143 |                  49 |
| December   |            2 |               0 |                   2 |            191 |                   2 |

December is an open month at retrieval and November has no WPR rows. September and October cover all six regions, but October has fewer mapped reports. August–October are candidates for a common closed month, not an accepted choice. An 80% threshold relative to the 157 distinct mapped 2026 reporters would select August (129/157); this denominator and threshold are provisional proposals, not an official WHO completeness rule. The companion files establish the measure and support onset date basis; the owner must approve the coverage rule and zero semantics remain qualified by inconsistent formal zero reporting.

## Supporting files and reconciliation (2026-12-23)

The owner downloaded the following originals at approximately 16:11 local time. Both have valid file types and passed ZIP integrity inspection; neither has been changed. Original HTTP headers were not captured. All three repeat-download hashes matched their original values on the same date (see acquisition notes). This establishes repeatable access to this release on that date, not future endpoint stability.

| Artifact (under `downloads/2026-12-23/`) |     Bytes | SHA-256                                                            |
| ---------------------------------------- | --------: | ------------------------------------------------------------------ |
| `403-table-web-reporting-data.xlsx`      |   232,749 | `2581daaa0ac763596b2cdce1dd4ffc96383de0d996c9f026af35e31e3f5a3d75` |
| `global-mr-update.pptx`                  | 8,125,308 | `cfad3ba4f9398f652c2f336addeee57ecf85e074f32f6ce51d152c46c53ec977` |

- Reporting workbook: `Read Me` and `WEB`, 2,599 unique country/year rows spanning 2012–2026, with a three-row header naming confirmation categories and incidence fields. Its title explicitly dates the data to December 8, 2026. This is a provisional annual rollup of monthly surveillance, not the official annual JRF series. It uses the term total confirmed for clinical + epi-linked + laboratory-confirmed cases.
- December 2026 global update, slides 2, 4 and 75 (methodology text inherited from slide layout 67): case-based submissions contain onset date, reporting country and final classification; aggregated submissions use onset month/year. WHO prefers national aggregate counts where both systems are submitted. Onset-month is the supported interpretation for the primary table; there is no row-level date-basis flag, and country procedures may vary. The report notes a two-to-three-month reporting delay and unknown completeness. Its data are received through regional offices; it should not be treated as real-time.
- **Pending classifications:** the current update temporarily includes unclassified/pending cases as clinically compatible; future results can reclassify or discard them. Use the source's existing total, not a new sum or a claim that every case is confirmed. Proposed user label: **Provisional reported measles cases**; clarify inclusion of pending/clinically compatible, epidemiologically linked and laboratory-confirmed cases.
- **Zero interpretation:** the methodology explicitly states formal zero reporting is inconsistent between Member States. A numeric zero in an existing country-month row is a literal published provisional count with matching classifications, not evidence of complete zero reporting or an absence of transmission. Missing country-month rows must remain unavailable; confirm whether source-specific defaults could create artificial zeros before accepting a zero-publication rule.
- **Cross-artifact reconciliation:** for 2026 all 177 country IDs match the annual companion; summing each country's monthly total and three classifications matches all 708 corresponding annual fields. For 2025 all 184 country IDs and all 736 fields likewise match. All 84 region/global month-total cells for each of 2026 and 2025 match slide 4, as do each year's seven reporting-country counts and 28 regional/global classification/total fields. These calculations are inspection-only, not new observations or published data. The annual companion cutoff and exact numerical parity support using December 8 as the data-as-of date for this matched release; the primary workbook alone specifies only December 2026.
- The slide deck's December zero totals include areas with no rows at all and cannot be taken as country zero reports. The deck reports 177 of 194 Member States supplying some 2026 surveillance; this is annual coverage, not coverage of any given month. Historical negative rows remain unresolved and should not enter a nonnegative serving metric.
- No explicit adaptation/redistribution authorization was identified in the inspected source disclaimer, definitions, methodology or distribution guidance. The deck supplies a reporting contact, and the portal lists a general data contact. Neither has been contacted. No external data publication is authorized by this inspection.

## Source-preservation policy (owner direction, 2026-12-23)

Outbreak Tracker is a surveillance display, not the producer of the original observations. The owner directs us not to alter WHO data. Use the existing published measles total rather than a newly calculated sum, retain classification fields as published, and preserve original country codes/names, periods and release provenance. Store application identifiers, geography relationships, selected periods, display labels and quality annotations separately from the source values. Never impute, correct, round, normalize, combine periods or reclassify observations. Keep original bytes and revision history intact.

Proposed serving rules for owner approval: display literal nonnegative totals from the selected country/month as published; label literal zero as a provisional source value with a prominent incomplete/inconsistent zero-reporting qualification, never as absence of transmission. Absent rows or blank cells stay No data; retain negative historical values in the original archival artifact and flag them as unsuitable for the nonnegative serving metric, without interpreting them as corrections or changing them to zero. Do not publish quarantined counts as valid observations. No unsupported state/province estimates or national-value substitution.

Recommend a common closed month, August 2026 for this release (135 country rows, 129 mapped including 29 literal zero and 100 positive, 82.2% of the 157 mapped countries with any 2026 record). This 80% threshold is a proposed display policy, not a WHO completeness measure; October would be newer but cover only 111 mapped source countries. Owner approval of metric label, threshold and geographic/zero serving rules remains pending. The project can preserve all observations without serving every historical value on the current map.

## Reuse review — not cleared

[WHO general dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) were reviewed on 2026-12-23. Sections 1 and 3 permit public-health extraction, inclusion and distribution subject to attribution to WHO and underlying reporting countries. Section 4 limits alteration without prior written permission to minimal publication styling; section 9 requires clearance for third-party components. Commercial promotion and implied WHO endorsement are prohibited; do not reproduce the WHO emblem.

The portal's own footer links to [WHO permissions and licensing](https://www.who.int/about/policies/publishing/copyright) and [website copyright notice](https://www.who.int/about/policies/copyright-notice), checked on December 23. The former describes permission for materials not licensed under CC BY-NC-SA 3.0 IGO, explicitly including electronic database products/services; the latter distinguishes noncommercial extracts from substantial reproductions and directs inquiries to the responsible programme. The general dataset license supports noncommercial public-health extraction/display of unchanged counts; the relationship between that license and portal-specific footer terms for systematic database/API redistribution has not been established. No explicit CC license, third-party clearance or adaptation authorization was identified in the source notes. The owner-approved source-preservation approach reduces the need for substantive alterations but does not alone establish permission for redistribution. The owner directed us to continue local development without emailing WHO now; the general data terms support extraction for public-health purposes. Defer the public reuse decision until before publication. Do not claim that WHO has approved our project or that a source-specific license has been verified. Dataset-specific reuse terms and any third-party credits or required permissions remain to be confirmed. Do not assume the CC BY 4.0 default for another WHO portal or the repository MIT license applies. Seek clarification about whether the general licensed-use provision covers preserving original observations with separate application metadata, lossless format conversion, selective display, and redistribution through the public database/API and static bundles; do not request permission to change counts because that is outside the approved scope. Do not include the original files in Git while clearance remains unresolved. The [portal data contact guidance](https://immunizationdata.who.int/docs/librariesprovider21/additional-datasets/how-to-access-more-data.pdf) identifies vpdata@who.int as a data inquiry contact; no inquiry has been sent.

## Acceptance gate (pending)

- [x] Record sizes, SHA-256, URLs, approximate retrieval times, matched release date, sheet/header layout and source notes.
- [x] Repeat retrieval and compare SHA-256/release identity: all three matched byte-for-byte and by SHA-256. Original HTTP headers were not captured; retain headers on future acquisitions.
- [x] Inspect classifications, onset-date basis, provisional revision methodology and reconcile 2025–2026 country classifications and month totals against companion files.
- [ ] Confirm interpretation of literal zeros versus formal zero reporting and clarify historical negative counts.
- [x] Enumerate country codes, regional/global aggregate rows, duplicates, unknown codes, coverage by 2026 month, mapped and unmapped countries, positive counts, explicit zeros, missing/blank/suppressed/invalid values. Compare codes against `src/data/geography/country-codes.json` and actual globe geometry. Do not conflate all-time reporting coverage with current-month map availability.
- [ ] Keep pre-2026 observations as history; recommend a common closed 2026 month with an adequate coverage threshold to be decided after inspecting the data. Do not backfill missing countries from earlier months. Recommend strict no-data for unsupported state/province selections until an approved regional source exists.
- [ ] Confirm redistribution/adaptation clearance and attribution for the particular workbook; agree on metric, period selection and geographic fallback with the owner.

## Phase 7.3 — Private preparation (2026-12-23)

The owner approved continuing local development under the source-preservation policy. Local technical acceptance is not public reuse clearance. `provenance.json` pins all three original artifacts, dates, terms, expected diagnostics and provisional preview rule. Public catalog membership, snapshot publication and any cloud database write remain disabled.

Run `npm run prepare:measles` from the repository root (Node and Python 3 standard library, no new dependencies). The command verifies the exact SHA-256/size of all three original files, reads the pinned workbook's WEB sheet without changing it, validates exact headers, source rows, geography, classifications and onset-month bounds, and calls the existing `acceptBundle`. Header/source cells retain their original strings or null (no numeric data changes); parsed nonnegative published totals are used directly. Numeric blanks are not converted to zeros. The 14 historical records with negative source counts are retained with their original fields, but represented as invalid/null in the validated nonnegative metric. No invented country-month records are created.

The full validated archive and separate proposed closed-month preview selection are written atomically to `downloads/prepared/who-measles-local.json`. The complete archive retains all 2012–2026 rows, while the preview points only to August 2026 source observations. The ignored directory must not be staged, committed, imported into published map snapshots or synchronized to Neon. The new registry ID alone is not a public catalog entry. No new production snapshots are built.

Actual local preparation succeeded: 25,376 rows, 193 countries, 165 geometry matches, 1,440 current-year records, 23,936 historical records (149 missing, 14 invalid), 177 current-year countries (157 mapped), and 135 source rows for August (129 mapped, including 29 literal zero). Annual aggregate reconciliation for 2025 and 2026 passed. These results are inspection/preparation diagnostics, not WHO completeness measures or new epidemiological estimates.

The owner confirmed `npm run test:measles`, `npm run test:shared`, `npm run test:catalog`, `npm run test:search`, and lint passed and committed Phase 7.3 as `0babc8a`. Synthetic fixtures have no source observations. The proposed 80% coverage threshold and use of literal zeros as qualified source values remain subject to owner review. The existing public catalog must continue to list only influenza and dengue.

Public reuse clearance and publication approval remain open. No published artifacts may be committed or served while clearance is unresolved.

## Phase 7.4 — Isolated candidate maps

The owner requested the next subphase after confirming Phase 7.3. Run `npm run prepare:measles-maps`. It re-prepares the pinned private archive, verifies rebuilt baseline snapshot parity against the existing static resources, and generates an isolated 110-resource set under `downloads/candidates/<run-id>/` with a `LOCAL-ONLY.json` manifest. Each generation uses a new directory and stages outputs before rename; prior candidates remain private and untouched.

The candidate contains the original 108 paths (including its updated catalog), two new resources (`measles.json`, `measles-details.json`), and a manifest that is not a catalog resource. The 107 other baseline payloads are unchanged. The existing catalog builder validates selected map/detail rows against the validated observations and only recognizes the proposed Measles metric. The map contains 135 national source rows for August 2026, with 129 mapped reports and 29 mapped literal zeros. Unmapped records remain traceable; missing countries are not backfilled. Strict national scope is retained. Source classification fields and citations are in the details; no raw history is included in the resource set.

Run `npm run test:measles-maps`, `npm run test:catalog`, `npm run test:search` and `npm run lint` to verify the new builder and normal discovery paths. Candidate tests use synthetic input (no private workbook needed). The actual preparation command succeeded with the expected 110 resources; the owner confirmed the four requested checks passed and committed Phase 7.4 as `8783310`. The normal static catalog, loader and database sync path still include only Influenza and Dengue. No candidate is publicly published; do not commit the ignored candidates or wire them into normal builds before public reuse clearance.

## Phase 7.5 — Private local visualization

See [disease view](../../../../docs/disease-view.md) for the explicit loopback-only development command and owner verification checklist. The existing map and catalog loaders are unchanged in ordinary modes. The private development mode overrides only the candidate catalog, Measles map and deferred Measles detail resource. No raw workbook or archive is served, and the private mode cannot be built for deployment. This is still a private candidate; no Git data redistribution or database/production publication.

## Phase 7.7 — Selected release candidate (2026-12-24)

The owner accepts the faithful extraction interpretation documented in the [release review](../../../../docs/phase-7-release.md). The private workflow and original metadata remain local-only; the separate `npm run prepare:measles-release` command regenerates the selected-month extract for the normal builder. It retains only national August 2026 total counts and necessary source fields/metadata. The 110-resource local release candidate is prepared, not deployed. The owner will run verification before database synchronization and production release. No written authorization is claimed.
