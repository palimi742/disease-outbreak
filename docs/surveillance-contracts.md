# Surveillance contract implementation (updated 2026-12-16)

The executable v1 contract lives in `src/lib/surveillance/`:

- `catalog.js`: stable disease and metric identities, definitions, kinds, units,
  presentation domains, and formatters. Count and rate domains are independent
  of percent bounds; count legends cap at their labeled maximum (`20,000+`).
- `contracts.js`: canonical series/observation identities, reference validation,
  duplicate-revision checks, date/status/value/component validation, and atomic
  acceptance. Different ingestion runs can retain revisions of one observation.
- `influenzaAdapters.js`: pure WHO, CDC, PHAC, and Mexico adapters. The existing
  selectors still operate on unchanged legacy fields, with shared observations
  attached as `shared`; the selected card reads the shared value. Full source
  rows remain available as typed-by-provider `sourceDetails`. National fallback
  stays a serving decision and never creates a provincial observation.
- `dengueAdapter.js`: separate interval and cumulative adaptation of source
  counts, plus a publication gate. The acquired official country sample is
  accepted for confirmed personal/noncommercial use. Adapter v2 records calendar-derived reporting
  windows and their evidence. `pahoCalendar.js` validates PAHO Sunday–Saturday
  year/week labels: EW 44 is November 1–7, 2026; cumulative EW 1–44 starts January 4. The dates are nominal reporting windows, with event date basis unspecified.
  Unresolved or mismatched periods cannot pass publication. Incidence is cataloged
  but not published without source-reported values and a reference population.

Legacy retrieval, acceptance times, and cryptographic hashes are null where
unknown. Deterministic non-cryptographic content fingerprints namespace legacy
run IDs; they are **not** presented as artifact SHA-256 hashes. Source snapshot
paths and row indexes identify the legacy records. PAHO's PDF has a verified
SHA-256. Revision history storage and database migrations remain later work;
validation supports candidate history, but this app serves immutable snapshots.
Dataset definitions remain source-specific, including separate Mexico patient
settings, CDC partial New York, and distinct unmapped CDC reporting areas.

Run `npm run test:shared` for full-row adapter parity, every available WHO
week/source fallback comparison, regional fallback, official PAHO table totals,
publication rejection, and clearly synthetic count/cumulative/revision fixtures.
The PAHO country snapshot is accepted and is included in the worldwide dengue map. Switching
clears the other disease's data, units, legends, controls, dates, and sources.
The shared dataset carries its adaptation license and notice; the source retains
its original license. Publication requires noncommercial clearance and attribution
metadata as well as data validation. See `data/raw/paho/dengue/NOTICE.md`.

Runtime/rendered checks verify all 18 observations, missing versus zero, a Mexican
state using a national value, independent influenza/dengue enablement, and source
license details. Full interactive browser comparison remains pending because the
browser access host was unavailable. No unattended refresh or database is added.

## Worldwide dengue extension

`whoDengue.js` adapts the official WHO API's `CASES` field to the distinct
`dengue_reported_cases` metric. It preserves the original country record, nulls,
explicit zeros, source calendars, and supporting case/population fields. Source
end dates are calendar-derived and flagged. Country-specific definitions and
reporting-calendar dimensions keep different streams separate.

`latestWhoDengue` prepares the latest closed interval separately by country and
source reporting frequency, retaining missing results. `dengueSelection.js`
then builds one worldwide response from the accepted WHO and PAHO records. It
chooses the newest usable interval, with PAHO preferred on equal endpoints and
weekly resolution preferred on remaining ties. A newer missing stream is retained
in source history while an alternative accepted usable stream is explicitly
marked as fallback. Selection does not change canonical observation identities.

There is no reporting-mode selector. All 161 available country/territory values
are shown together (90 weekly, 71 monthly), with actual dates on the card and
source-specific details in Learn more. The count legend explicitly says reporting
periods vary; this is not a synchronized risk comparison. Counts are never added,
differenced or normalized into another period, and the map does not substitute
confirmed cases for total reported cases.

The raw WHO snapshot has 194 locations. Its selected streams alone have 144
distinct reported locations; the combined response uses usable PAHO reports for
additional countries, reaching 161, with 33 remaining missing. This does not
establish complete/current global coverage. `npm run prepare:who-dengue` validates
the full original artifact before replacing the compact serving snapshot, then
formats generated JSON with Prettier. Raw source bytes are excluded from formatting
to preserve the hash. See `data/raw/who/dengue/README.md` and `NOTICE.md`.

## US and Canadian dengue reports (2026-12-17)

`northAmericaDengue.js` adapts CDC ArboNET jurisdiction CSVs and PHAC's official annual NML study into distinct confirmed/probable and travel-related laboratory case metrics. The USA report is year to date through December 15, 2026, aggregating only 50 states and DC; territory counts remain excluded. Every travel stratum reconciles to the official all-jurisdiction summary. The Canada report is an annual 2025 NML-only pilot result with partial coverage, not a complete national count. It retains the study's mixed date basis and explicit historical/limited-coverage flags.

The worldwide selector accepts these dated reports alongside WHO/PAHO streams without changing their canonical identities. Cards, tooltips, legend and Learn more distinguish year-to-date and historical annual periods. Subdivisions receive explicit national-observation labels. The combined response now has 163 reported locations (90 weekly, 71 monthly, one year-to-date, one historical annual) and 31 missing. Earlier counts in this document describe the WHO/PAHO-only checkpoint.

`npm run prepare:north-america-dengue` verifies every raw artifact's SHA-256, parses and validates both sources, and replaces one serving snapshot atomically. Source-specific preparation and provenance are in the [CDC notes](../data/raw/cdc/dengue/README.md) and [PHAC notes](../data/raw/phac/dengue/README.md). `npm run test:dengue` includes reconciliation, malformed/missing count rejection, cutoff mismatches, period/coverage semantics, original WHO missing-record preservation, national fallback and rendered source/license checks. Retrieval and storage of durable revisions remain unscheduled.

## State-level CDC dengue extension (2026-12-17)

CDC adapter v2 retains the national aggregate and adds 51 subnational state/DC locations and series with a USA parent. Each state preserves its explicit `All` row and travel strata; absent state rows have missing/null observations and absent travel strata remain null. The snapshot has 44 reported state/DC counts. Texas is 49 cases through December 15, 2026, distinct from the USA's 1,814. Crosswalk, per-row parity, national reconciliation and synthetic explicit-zero checks guard preparation.

`regionalDengueRows` exposes state observations separately from worldwide country selection so they cannot replace a country count or inflate national coverage. The serving hook combines country and state IDs for lookup. US subdivision requests resolve only their own CDC row; other countries retain labeled national fallbacks. Cards display source snapshot freshness and checked dates separately from observation dates. Re-downloaded CDC export hashes matched on December 17; unattended retrieval remains future work.

## Active reporting year and Canadian source review (2026-12-17)

The current dengue view filters both country and regional observations to reporting year 2026. `worldwideDengueRows` and `regionalDengueRows` accept a reporting-year argument; the hook supplies the explicit year in the Canadian source review manifest. Publication/retrieval dates do not determine inclusion. The earlier 2025 PHAC/NML observation remains in its source snapshot but cannot fill the current Canadian map. National coverage is now 162 reported values and 32 missing; US state coverage remains 44 reported jurisdictions.

No usable 2026 Canadian provincial case-count source was verified. Canadian subdivision lookup is strict, with no national-value fallback; all 13 remain unavailable with a dated source-review explanation. Historical Alberta 2024 and PEI 2025 artifacts, checksums and visually checked count-table extracts are research evidence only. No unused provincial runtime adapter or historical-view UI was added. See [review notes](../data/raw/canada/dengue/README.md). Tests enforce year filtering (including exclusion of older zeros), archival preservation, province unavailability and current rendered source text.

## Phase 7.3: WHO monthly measles (private candidate only)

The internal registry defines `measles` and `measles_provisional_reported_cases`. `whoMeasles.js` validates the source total and classification fields but never recalculates the serving value; dates describe onset months. Literal zeros are qualified provisional counts; missing cells remain null and historical negative counts are invalid/null in the observation contract with original source fields preserved. The local adapter uses `acceptBundle` and stores source rows and release provenance. No published disease entry, build registration, database import or view adapter is added.

Run `npm run prepare:measles` after acquiring the pinned official artifacts. Output is private and Git-ignored; the candidate archive is not a serving snapshot. See [source notes](../data/raw/who/measles/README.md) for exact source hashes and acceptance boundaries.

## Phase 7.7: Selected Measles release extract

The normal local snapshot and import builder receives a separately validated selected-month bundle with only the 135 national observations and their matching locations, definitions and series. It retains the original source total and row locator, uses a selection-specific ingestion run identity and records the owner-accepted WHO terms interpretation without asserting written authorization. The original private archive is not imported. See [release review](phase-7-release.md).

## Phase 7.8: CDC regional measles preparation (private candidate)

`cdcMeasles.js` adapts the pinned CDC map's 2026 group into a distinct `measles_cdc_confirmed_resident_cases` count series. It retains the original numeric fields and source locators, provisional status and epidemiological year-to-date period, excluding other map time groups and international visitors. The existing 50 compatible subdivision geometries are mapped; New York excluding NYC and NYC remain distinct unmapped jurisdictions. No national observation is derived. The private preparation command verifies artifact hashes and reconciles the resident total as a diagnostic only. The source metric is not comparable to the WHO monthly map. No published resources or catalog entries change at this step. See [CDC source notes](../data/raw/cdc/measles/README.md) for preparation and verification commands.
