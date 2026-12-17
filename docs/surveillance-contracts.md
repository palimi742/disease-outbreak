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
