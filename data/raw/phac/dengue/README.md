# PHAC / NML historical dengue laboratory study

**Archive only:** the current map is restricted to 2026 observations. This 2025 study is retained as source history for a future timeline and is not displayed as a current Canadian or provincial count.

The [official Canada Communicable Disease Report publication](https://www.canada.ca/en/public-health/services/reports-publications/canada-communicable-disease-report-ccdr/monthly-issue/2026-52/issue-9-september-2026/travel-related-dengue-zika-chikungunya-canada-2025.html) reports **48 laboratory-based travel-related dengue cases among 325 persons tested at NML in 2025** (Table 1). Published September 2026; page details dated September 3, 2026. Retrieved December 17, 2026. The saved official HTML and SHA-256 in `provenance.json` retain the table, definitions, footnotes and CC BY 4.0 statement.

## Coverage and interpretation

This is a historical annual result from the Retro 3 feasibility pilot, **not a current weekly report or complete Canadian case total**. Testing at the National Microbiology Laboratory covers confirmatory serology from all provinces/territories, but routine molecular testing from British Columbia, Alberta, Ontario and Quebec is outside this dataset. High-volume temporary referrals were excluded by the study. These limitations remain visible on the card and in Learn more; provinces receive a labeled national-study fallback, not fabricated provincial counts.

Footnote b gives the pilot's working laboratory definition using PCR detection, qualifying seroconversion/PRNT changes or specified IgM/IgG evidence. Canada has no national case definition for this pilot measure. Footnote c assigns year using the earliest available sample collection, sample receipt or symptom-onset date. Annual January 1–December 31 bounds are calendar-derived, not verified onset dates. The persons-tested field is context, not a positivity denominator for this map.

No current national weekly Canadian dengue feed was verified in this research. The older general PHAC surveillance page's approximate annual imported-case range is not an observation and is not used. The 2025 study is kept distinct from WHO/PAHO suspected-case streams and CDC confirmed/probable reports through its own metric and definition.

## Reproduction and refresh

Run `npm run prepare:north-america-dengue` and `npm run test:dengue`. Preparation verifies the original HTML hash, locates Table 1, validates the 14 distinct annual rows for 2012–2025, and retains the latest annual dengue value. It does not use neighboring Zika or chikungunya tables. Missing/malformed cells are rejected rather than becoming zero. Full source rows remain in source details.

To refresh, find a newer official CCDR update, verify its coverage, definition, year basis and license, preserve the original HTML, update provenance hashes and preparation input paths/expected table years, then inspect the output and run validation. A newer article is not necessarily a newer observation period. Retrieval is manual and no schedule is configured.

## Attribution and reuse

Public Health Agency of Canada, BCCDC Public Health Laboratory, Alberta Precision Laboratories, Public Health Ontario Laboratory. Travel-related dengue, Zika and chikungunya in Canada, 2025: Update to results from a feasibility pilot study on laboratory-based surveillance. Can Commun Dis Rep 2026;52(9):377.

The publication explicitly uses [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app retains the original dengue value, adds calendar bounds, source identifiers and map presentation, and supplies attribution and the license link. PHAC and the contributing laboratories do not endorse the app. This third-party publication is not relicensed under the project's MIT license.
