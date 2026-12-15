# CDC FluView state-level laboratory audit

Downloaded **2026-12-15** from
[FluView Interactive](https://gis.cdc.gov/grasp/fluview/fluportaldashboard.html).
Download settings: ICL/NREVSS checked, ILINet unchecked, State selected,
all jurisdictions selected, season 2026–27. The export includes both lab types.
The ZIP is preserved alongside its two extracted CSV files.

## Observed contents

- `ICL_NREVSS_Clinical_Labs.csv`: 486 rows, 54 jurisdictions, 2026 MMWR
  weeks 40–48. Each CSV starts with one quoted explanatory line before its
  actual header. No duplicate region/year/week keys were found.
- `ICL_NREVSS_Public_Health_Labs.csv`: season-level totals in this export,
  with `SEASON_DESCRIPTION` instead of weekly year/week columns. Do not use
  it as weekly clinical-lab observations.
- Clinical columns: `REGION TYPE`, `REGION`, `YEAR`, `WEEK`,
  `TOTAL SPECIMENS`, `TOTAL A`, `TOTAL B`, `PERCENT POSITIVE`,
  `PERCENT A`, `PERCENT B`.
- 105 clinical rows contain `X` for unavailable values. Do not convert to zero.
  The download does not identify the specific reason for each unavailable row.
- Nine Puerto Rico rows have zero specimens and reported 0%: denominator zero
  means positivity is unavailable, not a measured 0%.
- 372 rows have numeric positivity and positive tested counts. All match
  `100 * (TOTAL A + TOTAL B) / TOTAL SPECIMENS` within 0.011 percentage points
  (allowing for displayed rounding).
- Week 48 has 54 rows: 16 unavailable (`X`), one zero-test row, 37 usable rows.
- Example: Texas, 2026 week 48, 6,885 specimens, 1,581 A positives,
  61 B positives, CDC reported positivity 23.85%.

## Geography and time

Existing globe geometry includes 50 US states and DC. Names match 51 CDC
jurisdictions directly. New York City, Puerto Rico, and Virgin Islands have
no corresponding administrative shape in this file. Although Puerto Rico
may exist in the separate world boundary file, it needs an explicit territory
join rather than a US state join.

CDC reports New York and New York City separately. The
[Delphi clinical-lab source documentation](https://cmu-delphi.github.io/delphi-epidata/api/v5-signals/fluview_resp_lab_clinical.html)
identifies New York as excluding NYC. Do not present it as full-state coverage
or silently combine it with unavailable NYC data. Keep this exception visible,
or leave the full New York polygon unavailable until properly represented.

CDC uses MMWR epidemiological weeks (Sunday–Saturday), whereas our WHO
output uses ISO weeks (Monday–Sunday). CDC 2026 week 48 ends December 5:
November 29–December 5. WHO ISO week starting November 30 covers
November 30–December 6. These overlap but are not identical. Retain
`periodStart`, `periodEnd`, `weekSystem`, original year, and original week.
Any UI alignment must display the real periods rather than claim equality.

## Proposed integration (not yet implemented)

1. Prepare a separate CDC clinical-lab JSON; retain counts, reported positivity,
   unavailable statuses, reporting jurisdiction, source, and actual date interval.
2. Map state names explicitly to existing `US-XX` feature IDs. Preserve special
   jurisdictions separately. Do not guess mappings for missing geometry.
3. Add a regional data mode/selector. CDC clinical laboratories are not the
   same source category as WHO sentinel surveillance; do not relabel them.
4. Resolve an area by its state ID for regional mode and country ID for national
   mode. Regional gaps should be gray or show an explicitly labeled national
   fallback. Do not silently present a national value as a state observation.
5. Show CDC source, actual week interval, tested count and jurisdiction caveats
   in the details panel; update the current blanket national-value labels.
6. Keep the same percentage color scale, but explain the sampling differences:
   equal colors represent equal observed percentages, not equal infection risk.

CDC notes that clinical laboratories are useful for activity timing/intensity,
whereas public-health labs often receive previously positive specimens.
Testing practices differ geographically, so positivity should not be used as
an unqualified ranking of population disease burden.
[CDC surveillance methods](https://www.cdc.gov/fluview/overview/index.html).

This audit covers one current-season snapshot, not historical coverage or a
verified stable API. Additional seasons must be exported and audited separately.
