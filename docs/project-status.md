# Project status

Updated: 2026-12-16.

## Current goal

Prove reliable disease switching between influenza and dengue using a shared observation model.

## Completed

- Influenza globe and source-specific WHO, CDC, PHAC, and Mexico preparation.
- Executable shared contracts, four influenza adapters, and full-row parity and fallback checks. See [contract implementation](surveillance-contracts.md).
- Dengue adapter and manually transcribed official PAHO EW 44 country table. Its 18 country/territory rows reconcile to both printed totals; missing countries are not zeros.
- Metric-specific dengue count presentation and source details. Switching to dengue clears influenza percentages, controls, dates, and sources; the accepted dengue snapshot now supplies 18 country/territory values.
- Reporting-period review: PAHO EW 44, 2026 is November 1–7; cumulative EW 1–44 is January 4–November 7. These are calendar-derived reporting windows, not harmonized event dates or a completeness guarantee. Primary calendar and national bulletin evidence, the conflicting secondary date, and the source-priority decision are recorded in [PAHO notes](../data/raw/paho/dengue/README.md#reporting-period-resolution-2026-12-16).
- Adapter v2 propagates period evidence and validates PAHO year/week dates, including epidemiological-year boundaries.
- Reuse review: PAHO's post-2019 publication policy supports the user's confirmed personal/noncommercial use. Source license, adaptation license, attribution, changes, and disclaimer are recorded in the [data notice](../data/raw/paho/dengue/NOTICE.md), the snapshot, shared output, and app source panel. Commercial use is not cleared.
- Accepted weekly dataset: 18 observations for November 1–7, 2026. Automated runtime checks verify enablement, national fallback, missing versus zero, and rendered license/source details.
- User-provided globe screenshot verifies Brazil's 18,756 weekly cases, the count legend, and the November 1–7 tooltip dates. This visual evidence covers that selected state of the app, not the full switching sequence.

## Global dengue expansion

- Added the official WHO Global dengue surveillance xMart export and a pure adapter. The raw artifact has 5,832 records for 194 places across all six WHO regions; the source hash and terms are retained in [WHO notes](../data/raw/who/dengue/README.md).
- One worldwide map combines WHO and PAHO reports without a user-facing weekly/monthly selector. It has 161 reported values (90 weekly, 71 monthly) and 33 missing results. Each country's actual period remains visible and Learn more shows its specific source, definition, attribution and terms.
- Selection uses the newest usable closed interval per country. PAHO wins equal endpoints; weekly resolution wins remaining equal endpoints. A newer missing stream can use a separately accepted usable stream with an explicit fallback reason. Counts, calendars, definitions and original source records remain intact; values are never summed, differenced or rescaled.
- The map legend says reporting periods vary. Counts covering different windows are not presented as synchronized disease-risk measurements. The raw source record remains authoritative.
- Added repeatable local preparation (`npm run prepare:who-dengue`), atomic serving output, checksum/period/count validation, and runtime/rendered tests. Retrieval is not scheduled.
- Dot separators were removed from the interface.

## Next task

Check the combined worldwide display interactively: select India (33,864 monthly cases), Viet Nam (8,898 weekly cases), Brazil (18,756 PAHO weekly cases), a missing place, and a reported zero. Confirm dates and the selected country's source under Learn more, then return to influenza. Native Chrome loaded the local globe, but later UI calls timed out before the full sequence was verified. Automated runtime and rendered checks cover these cases.

Database/API, durable revisions, unattended retrieval, and scheduled refreshes follow the two-disease proof. AI product features remain later work.

## Boundaries

Changes remain local and uncommitted. The source PDF's values and SHA-256 are unchanged by the period review. Regional export acquisition does not establish country coverage or an unattended API. The `.gitignore` rule excluding `docs/shared-data-model.md` is preserved; the draft remains local. Current executable model documentation is in `surveillance-contracts.md`.
