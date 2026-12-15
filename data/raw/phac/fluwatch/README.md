# Canadian provincial influenza data audit

Source: [PHAC FluWatch+ Explore the data](https://health-infobase.canada.ca/respiratory-virus-surveillance/explore.html).
Inspected and downloaded on 2026-12-15. The page reports updated 2026-12-11,
with observations through week 48 ending 2026-12-05.

## Findings

The laboratory CSV download saved here contains 140 rows across 10 viruses
and 14 surveillance weeks (35–48), but **Jurisdiction is Canada in every row**.
It contains national history, not the provincial data needed for the globe.
Do not fan these national values out as if they were provincial measurements.

However, Table 1 on the same page supports "province and territory" and
"selected week" and shows tests/detections for all 13 jurisdictions. Both
week 48 and week 47 were verified directly in the table. The selector offers
weeks 35–48. A stable bulk provincial download or API has not yet been verified.

Observed influenza counts for week 48 ending 2026-12-05:

| Province/territory        | Tests | Detections |
| ------------------------- | ----: | ---------: |
| Newfoundland and Labrador |   409 |         50 |
| Prince Edward Island      |   193 |         38 |
| Nova Scotia               |  1274 |        148 |
| New Brunswick             |  1122 |        120 |
| Quebec                    | 12020 |       1873 |
| Ontario                   | 11716 |       1490 |
| Manitoba                  |  1434 |        238 |
| Saskatchewan              |  1671 |        354 |
| Alberta                   |  5439 |        897 |
| British Columbia          |  4652 |        603 |
| Yukon                     |    48 |         12 |
| Northwest Territories     |    49 |          9 |
| Nunavut                   |   119 |         15 |

These are transcribed from the rendered PHAC table, not extracted from the
national CSV. Positivity can be calculated as 100 * detections / tests.
Table guidance says total influenza A/B counts are used; do not add subtype
counts, as some represent additional subtyping of specimens from other labs.
Testing practices vary across jurisdictions. Small denominators, particularly
in territories, should be visible in tooltips and details.

## Proposed connection (not implemented)

- Obtain a reproducible provincial extract from the table or a verified official
  data file, preserving the original source and retrieval date.
- Prepare records keyed by province/territory + actual reporting period.
- Map to all 13 existing Canadian shapes (`CA-ON`, `CA-QC`, etc.). Explicitly
  handle "Quebec" in PHAC versus "Québec" in the geometry.
- Preserve tests, detections, computed positivity, and missing/zero-test statuses.
- Use the supplied week-ending date and real date interval; week 48 ends on
  Saturday December 5. Do not equate its week number with WHO ISO week 48.
- Add a Canadian regional hook/selector using the same percentage color scale.
  Resolve provincial values first, then clearly labeled WHO national fallback
  when unavailable. Show the actual source/date and specimen denominator.

The categorical province map uses activity levels with jurisdiction-specific
thresholds. It is a separate metric and should not be put on the positivity scale.

## Provincial extraction completed 2026-12-15

`provincial-table-2026-12-15.json` preserves the rendered table's influenza
columns for every available week, 35–48 of 2026: 196 rows including 14 national
validation totals. All 182 province-week counts are usable in this snapshot.
Each week's provincial tests and detections reconcile with its national row.
The snapshot records source URL, retrieval date, page update date, and extraction
settings. It is a dated extraction, not a live feed or the national CSV download.

Run `npm run prepare:phac` to validate it and generate
`src/data/surveillance/phac-influenza.json`. The parser rejects duplicate jurisdictions,
missing provinces, unmapped names, malformed counts, invalid date intervals,
and disagreements with national totals. Missing and zero-test observations
remain unavailable. Quebec is explicitly mapped to `CA-QC`.

To refresh, open the source page's Table 1, use "selected week" and "province
and territory", then extract the visible `Reporting laboratory`, `Influenza
tests`, and `Total influenza detections` cells for each available week. The DOM
contains hidden cells: filter out cells with no client rectangles before using
visible column positions. Record the selected week-ending date and year from
the page. Preserve `N/A` as null, remove thousands separators, and include the
Canada row for validation. Review the output against the visible table before
replacing the dated snapshot. Update the input path in `prepare-phac.js` if the
snapshot filename changes. Automated network refresh is not configured.
