# Surveillance data and methodology

This guide documents the currently published disease datasets, interpretation rules, source coverage, and manual preparation workflow. Coverage figures below describe the December 2026 source snapshots, not current live conditions. See [project status](project-status.md) for verification history and [surveillance contracts](surveillance-contracts.md) for the data model.

## January 1 local additions

The [Phase 9 source review](phase-9-source-review.md#january-1-local-candidate) identifies exact reporting periods, source links, gaps and terms. The production release predates these additions.

Mexican RSV counts are cumulative PCR detections. The source lacks an RSV testing denominator. US state RSV percentages use a centered three-week average. Other weekly percentages retain their own periods. South Korean sentinel rates have a separate legend and retain the source percentage.

WHO rhinovirus counts exclude the combined measurements displayed in the United States and Mexican states. The US totals are weekly. Mexican state totals are cumulative. Neither provider separates the two viruses in those fields. Hong Kong and Korean notifications retain local case definitions. African yellow fever observations include only country totals with explicit reporting cutoffs.

## US respiratory detections in the Phase 9.1 local candidate

[CDC NREVSS](https://data.cdc.gov/d/rgnm-fkqb) reports weekly laboratory detections for other human coronaviruses, human metapneumovirus and parainfluenza. Zoom into the US or search for an HHS region. The number represents the entire reporting region. The outlines cover the 50 states and DC. Territory participation may vary. These counts measure positive laboratory results, not unique patients or test positivity. Compare dates and testing coverage before interpreting differences. See the [selection rules](phase-9-source-review.md#phase-91-us-respiratory-regions).

## Influenza percentages

**Worldwide test positivity** is the share of reported surveillance specimens positive for influenza. It is not the percentage of residents infected or a measure of your personal infection risk. Testing practices, surveillance populations, and reporting dates differ across sources.

US states use CDC clinical laboratory data, and Canadian provinces and territories use PHAC FluWatch+ data automatically. Other locations use WHO national observations. Where local data is unavailable, the app uses an available national observation and identifies that fallback in the details. A national value displayed on a state or province is not a measurement specific to that region.

The default dates come from saved data snapshots. For WHO, CDC, and PHAC, the app chooses the newest week reaching at least 90% of the best geographic coverage across that source's last 12 available weeks. This is an app heuristic, not an official completeness rating. Missing WHO records fall back to another source for the same week, then the latest usable earlier observation within the loaded history. **The app does not fetch live updates automatically**, and the map can combine different reporting dates.

WHO positivity uses positive plus negative results as the preferred denominator, with processed specimens as a fallback. CDC and PHAC use positive detections divided by reported tests/specimens. Source details retain the actual denominator and date. CDC's New York series excludes New York City, so it is not used to represent the entire state.

### Mexico's separate metric

Select a Mexican state on the influenza globe and open **Learn more** to find the **Additional Mexico state report** below the test-positivity details. Choose outpatient, hospitalized, or pooled cases and a symptom-onset week. These controls affect only the report; the globe continues showing national test positivity for Mexico. The report is not available at country level or outside Mexico.

The percentage is confirmed influenza cases divided by confirmed plus negative classifications in the USMER surveillance data. Suspected, invalid, and unprocessed classifications are excluded. This is a case-classification share, not verified specimen test positivity or population prevalence. Patient settings have different sampling practices, so pooling them changes the population being measured. National positivity is never substituted into this metric. Recent records are provisional.

## Dengue counts

The current map uses **2026 observations only**, combining official WHO, PAHO and CDC reports. It supplies **162 country/territory values** (90 weekly, 71 monthly and one year-to-date), with 32 missing results among the 194 source locations. Missing reports stay unavailable rather than becoming zero. Country coverage excludes the additional 44 reported US state/DC values.

US states use their own CDC jurisdiction counts for January 1–December 15, 2026: Texas reports **49 cases**. The whole-USA selection shows **1,814 provisional cases** among residents of the 50 states and DC, including locally acquired and travel-associated cases. Territories are excluded and represented separately. Seven unlisted state/DC jurisdictions remain unavailable rather than receiving the national total or an invented zero. See the [CDC source notes](../data/raw/cdc/dengue/README.md).

**Canadian provincial coverage is not connected:** no usable official 2026 province-level dengue case-count dataset was verified in the source review. All 13 province/territory selections remain unavailable, with a dated explanation. Older sources were found (Alberta 2024, PEI 2025 and the national PHAC/NML 2025 study), but are excluded from this view and retained as historical research for a future timeline. A publication updated in 2026 is not necessarily data about 2026. See the [Canadian source review](../data/raw/canada/dengue/README.md) and [archived PHAC study notes](../data/raw/phac/dengue/README.md).

Within 2026, each country uses its newest usable dated report while retaining its aggregation and coverage. PAHO wins equal endpoints, with weekly resolution preferred on remaining ties. An alternative accepted 2026 stream can supply a usable value when another stream is missing; details retain the fallback reason. Counts from different streams are not combined, differenced or rescaled into another period. The explicitly labeled US national total aggregates mutually exclusive state/DC rows. Mexican states retain labeled national observations.

The card shows actual reporting dates, the most recent usable data in the saved source snapshot, and its source-check date and supplied cutoff. CDC exports were re-downloaded and matched on December 17, 2026. **Refreshes are not automatic.** Weekly, monthly and year-to-date counts still cover different windows and use source-specific case definitions; sharing the year does not make them synchronized risk measurements. A dated zero does not establish absence of current transmission.

**Learn more** identifies the source, case definition, attribution and terms. See the [WHO notes](../data/raw/who/dengue/README.md) and [PAHO notes](../data/raw/paho/dengue/README.md). PAHO reuse remains accepted for the confirmed personal/noncommercial use under its documented conditions; commercial use is not cleared.

## Measles (national and US regional deployed)

The candidate uses the original provisional WHO country-level monthly reported total, including clinically compatible cases (temporarily including pending cases), epidemiologically linked cases and laboratory-confirmed cases. The chosen common onset month is August 2026, based on the documented application coverage threshold; the source cutoff and download date are separate. Counts are not incidence, a measure of individual risk or a guarantee of complete reporting. A source-reported zero is qualified by unknown completeness; absent or missing observations remain unavailable. Country-level overview coloring does not assign the national count to subdivisions, and historical observations are retained separately.

See the [official WHO source portal](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data), [source review and provenance](../data/raw/who/measles/README.md), and [private visualization workflow](disease-view.md). The national release includes only selected national August totals and necessary provenance; raw workbooks and history remain private. See [release review](phase-7-release.md) for the owner-accepted reuse interpretation and deployment status.

The US regional release adds CDC confirmed resident jurisdiction counts for the 2026 epidemiological year through December 17 notification cutoff. The WHO monthly counts and CDC regional counts retain separate scales and definitions. The 52 CDC rows include five reported zeros and separate New York/NYC records, with no full-state NY value mapped. See [CDC source notes](../data/raw/cdc/measles/README.md). Owner confirmed regional production database synchronization, hosted API parity and live regional verification.

## Data sources

| Coverage                                                   | Source                                                                                                                                                                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Worldwide influenza national observations                  | [WHO FluNet](https://www.who.int/teams/global-influenza-programme/surveillance-and-monitoring/influenza-surveillance-outputs)                                                                                                              |
| US states                                                  | [CDC FluView Interactive](https://gis.cdc.gov/grasp/fluview/fluportaldashboard.html)                                                                                                                                                       |
| Canadian provinces and territories                         | [PHAC FluWatch+](https://health-infobase.canada.ca/respiratory-virus-surveillance/explore.html)                                                                                                                                            |
| Mexican state case classifications                         | [Mexico DGE / SISVER open data](https://www.gob.mx/salud/documentos/datos-abiertos-152127?idiom=es)                                                                                                                                        |
| Worldwide dengue national reports                          | [WHO Global dengue surveillance](https://worldhealthorg.shinyapps.io/dengue_global/)                                                                                                                                                       |
| Americas dengue national reports                           | [PAHO EW 44, 2026 country report](https://www.paho.org/sites/default/files/2026/11/2026-cde-dengue-sitrep-americas-epi-week-44-nov.pdf)                                                                                                    |
| US dengue, year to date (50 states and DC)                 | [CDC ArboNET](https://www.cdc.gov/dengue/data-research/facts-stats/current-data.html)                                                                                                                                                      |
| Archived Canada historical travel-related laboratory cases | [PHAC CCDR / NML study](https://www.canada.ca/en/public-health/services/reports-publications/canada-communicable-disease-report-ccdr/monthly-issue/2026-52/issue-9-september-2026/travel-related-dengue-zika-chikungunya-canada-2025.html) |

Reporting dates and source links appear in **Learn more**. Preparation notes and snapshot provenance are maintained under `data/raw/`. Simplified map boundaries may omit small territories; dataset coverage does not guarantee a visible polygon. Geographic-code attribution is in [country-codes-README.md](../src/data/geography/country-codes-README.md).

## Refreshing datasets

Follow each source's notes under `data/raw/` before replacing a snapshot, then run the matching preparation command:

```sh
npm run prepare:flunet
npm run prepare:cdc
npm run prepare:phac
npm run prepare:mexico
npm run prepare:who-dengue
npm run prepare:north-america-dengue
npm run prepare:maps
```

These scripts validate and transform local downloads; they are not live data-fetch commands. Run `prepare:maps` after the relevant source preparation commands to regenerate the snapshots used by the frontend, including when testing refreshed data locally. Preserve original source artifacts byte-for-byte when their checksums are recorded, along with source attribution and download dates. Inspect the output and run the relevant tests before publishing. Mexico preparation emits aggregates rather than patient-level records. The accepted PAHO table is manually transcribed and validated; no unattended PAHO retrieval is implemented.

## Phase 9 local follow-up, January 1, 2027

Map rows may override the primary metric with a validated series metric. Read it when formatting selections, tooltips and deferred details. Keep the primary legend tied to its own metric. Separate legends show weekly combined RV/EV, cumulative DGE records, US state RSV averages, national sentinel percentages and local notifications. Missing observations have no numeric value. The suppressed PHAC observation retains a null value, a distinct color and its source.

The new DGE series use symptom onset and year-to-date aggregation. Each record contributes once per virus group across both PCR columns. Sentinel percentages are source-reported with no inferred denominator. US HHS and national totals are separate geographic views. Never add them together.

The importer compares entire bundle contents for a reused run ID. The December bundles retain their original metadata. New HHS rows and the previously omitted suppression are separate supplements. The publication guard compares the complete resource digest again inside the transaction.
