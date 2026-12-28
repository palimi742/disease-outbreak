# Measles reporting-period review — December 28, 2026

Phase 7.8 decision checkpoint, before Canadian regional publication. This review uses the existing pinned source releases, not a new download or a change to the public map.

## Official WHO cumulative alternative

The [WHO provisional measles and rubella portal](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data) provides a separate [reported cases and incidence workbook](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/403-table-web-reporting-data.xlsx). Its `WEB` sheet is dated December 8, 2026 and contains original country/year total and classification fields. It is a provisional rollup of monthly surveillance, not the annual JRF dataset or a complete calendar-year count.

Rechecked the three previously acquired WHO artifacts against the pinned byte lengths and SHA-256 digests. Read the stored workbook values without executing formulas. All 177 country/year records for 2026 reconcile exactly with the available monthly source records (708 total and classification fields). See [WHO acquisition review](../data/raw/who/measles/README.md#supporting-files-and-reconciliation-2026-12-23) for the artifact hashes and definitions.

| Coverage diagnostic  | August monthly | 2026 cumulative |
| -------------------- | -------------: | --------------: |
| Source country rows  |            135 |             177 |
| Mapped country rows  |            129 |             157 |
| Mapped literal zeros |             29 |              20 |

Cumulative counts would provide 28 additional mapped country observations, but reporting completeness remains unknown. Of the 157 mapped countries with any 2026 data, 117 have rows for every month January–August, 107 January–September, 97 January–October, and 47 January–November. Row presence is not proof of complete reporting. December is still open; do not interpret absent months as zero or the release date as a universal onset cutoff.

Examples from the pinned release (not independent estimates of current incidence):

| Country       | August total | Original 2026 cumulative total | Monthly rows available |
| ------------- | -----------: | -----------------------------: | ---------------------- |
| United States |          700 |                          6,039 | Jan–Nov                |
| Canada        |            4 |                          1,047 | Jan–Nov                |
| France        |            1 |                            115 | Jan–Oct                |
| India         |        1,500 |                         30,888 | Jan–Nov                |
| Chile         |            0 |                              2 | Jan–Oct                |
| Australia     |      No data |                            123 | Jan–Jul, Sep–Oct       |

Use the original cumulative total in column H, not a computed sum, if this alternative is approved. Retain classifications and original source row identity; the reconciliation computations are verification only. WHO's total includes clinically compatible (temporarily including pending), epidemiologically linked and laboratory-confirmed cases. Label the metric provisional rather than confirmed-only. The source's literal zeros do not establish absence of transmission.

## Compatibility with the regional sources

| Source | Period in the pinned release                                       | Scope and case definition                                                                                                       |
| ------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| WHO    | August 1–31; alternatively 2026 reports available as of December 8 | National provisional reports; onset-month basis; completeness varies                                                            |
| CDC    | Jan 4–Dec 17, 2026                                                 | Confirmed US-resident cases, notification cutoff; NY/NYC reported separately                                                    |
| PHAC   | Jan 4–Dec 12, 2026 (weeks 1–49; updated Dec 21)                    | Reported confirmed and probable cases; rash onset or source-defined alternative date; visitors separate and Quebec scope caveat |

Sources: [WHO monitoring methodology](https://www.who.int/teams/immunization-vaccines-and-biologicals/Immunization-data-and-decision-making/surveillance/monitoring/provisional-monthly-measles-and-rubella-data), [CDC acquisition review](../data/raw/cdc/measles/README.md), [PHAC acquisition review](../data/raw/phac/measles/README.md). The existing CDC regional export is cumulative; a matching August-only regional series was not established. PHAC weekly companion rows do not establish an exact calendar-August, confirmed-only regional metric. No common complete reporting interval and definition has been established across all three pinned sources.

## Cumulative alternative considered

- Prefer the original WHO provisional 2026 cumulative totals for a national year-to-date overview, improving duration alignment and mapped coverage without inventing counts. Suggested label: **Provisional reported measles cases — 2026 reports available as of Dec 8, 2026**. Make variable completeness explicit in the legend and details.
- Preserve existing August observations and provenance for historical use; do not overwrite them or mislabel the cumulative measure as monthly. Use a distinct metric/period contract and review reuse scope before any expanded publication.
- Retain separate WHO, CDC and PHAC legends and regional scales, exact reporting dates and case definitions. A year-to-date view is not a harmonized comparison: do not sum across streams, rank disease risk, assign national values to regions or estimate an equivalent cutoff.
- If approved, implement and validate an isolated cumulative candidate, retaining the verified CDC and private PHAC records and unrelated datasets. Review the candidate's coverage, scale, displayed periods and build isolation before a separate release decision. A historical/monthly selector can be evaluated with Phase 9's historical exploration work rather than added here without design review.

## Decision

Retain the current WHO monthly national view for the Canadian regional release. The owner prefers a monthly timeline slider, now explicitly planned for Phase 9. The cumulative alternative is documented but not selected. Keep separate CDC and PHAC cumulative regional streams and clear reporting windows; do not present them as monthly observations.

No application code, prepared reports, published snapshots, database or deployment was changed during this research. The current public national view remains August 2026; Canadian regional publication is pending.
