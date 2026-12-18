# Outbreak Tracker

Explore influenza and dengue surveillance around the world on an interactive globe. Search for a disease and a country, state, or province, inspect its reported value, and open **Learn more** for dates, sources, definitions, and context. This app serves downloaded snapshots; it does not fetch live updates automatically.

The long-term goal is a full-stack global disease surveillance platform backed by PostgreSQL, a validated automated data pipeline, and a backend API. The globe will support historical trends and additional diseases, while keeping every displayed measurement traceable to its reporting source, period, definition, and applicable reuse terms.

## Using the globe

- Drag to rotate and scroll or double-click to zoom.
- Click an area to focus on it, or use **Find a location** to search by name. Press Enter to select the first match, or Tab to reach other results.
- **Currently viewing:** identifies the selected disease before you choose a location. The disease name uses a short text scramble, with reduced-motion support.
- The glass card shows the selected area's name, value, and a short explanation. Dengue cards include the actual reporting window.
- Country and region colors transition smoothly when the disease or data changes. Reduced-motion preferences disable this transition.
- The bottom-left key explains the colors. Gray means no usable data; reported zero is a valid result.
- Open **Learn more** for observation dates, reporting sources, denominator details, and the separate Mexico metric.

Influenza and dengue are connected. Measles, cholera, and COVID-19 are listed in disease search but do not yet have data. Switching diseases updates the values, units, legend, controls, dates, and source details together.

## Influenza percentages

**Worldwide test positivity** is the share of reported surveillance specimens positive for influenza. It is not the percentage of residents infected or a measure of your personal infection risk. Testing practices, surveillance populations, and reporting dates differ across sources.

US states use CDC clinical laboratory data, and Canadian provinces and territories use PHAC FluWatch+ data automatically. Other locations use WHO national observations. Where local data is unavailable, the app uses an available national observation and identifies that fallback in the details. A national value displayed on a state or province is not a measurement specific to that region.

The default dates come from saved data snapshots. For WHO, CDC, and PHAC, the app chooses the newest week reaching at least 90% of the best geographic coverage across that source's last 12 available weeks. This is an app heuristic, not an official completeness rating. Missing WHO records fall back to another source for the same week, then the latest usable earlier observation within the loaded history. **The app does not fetch live updates automatically**, and the map can combine different reporting dates.

WHO positivity uses positive plus negative results as the preferred denominator, with processed specimens as a fallback. CDC and PHAC use positive detections divided by reported tests/specimens. Source details retain the actual denominator and date. CDC's New York series excludes New York City, so it is not used to represent the entire state.

### Mexico's separate metric

In **Learn more**, select **Mexico confirmed share of classified USMER cases**. This view covers Mexican states and uses a separate blue scale. Choose outpatient, hospitalized, or pooled cases and a symptom-onset week.

The percentage is confirmed influenza cases divided by confirmed plus negative classifications in the USMER surveillance data. Suspected, invalid, and unprocessed classifications are excluded. This is a case-classification share, not verified specimen test positivity or population prevalence. Patient settings have different sampling practices, so pooling them changes the population being measured. National positivity is never substituted into this metric. Recent records are provisional.

## Dengue counts

The current map uses **2026 observations only**, combining official WHO, PAHO and CDC reports. It supplies **162 country/territory values** (90 weekly, 71 monthly and one year-to-date), with 32 missing results among the 194 source locations. Missing reports stay unavailable rather than becoming zero. Country coverage excludes the additional 44 reported US state/DC values.

US states use their own CDC jurisdiction counts for January 1–December 15, 2026: Texas reports **49 cases**. The whole-USA selection shows **1,814 provisional cases** among residents of the 50 states and DC, including locally acquired and travel-associated cases. Territories are excluded and represented separately. Seven unlisted state/DC jurisdictions remain unavailable rather than receiving the national total or an invented zero. See the [CDC source notes](data/raw/cdc/dengue/README.md).

**Canadian provincial coverage is not connected:** no usable official 2026 province-level dengue case-count dataset was verified in the source review. All 13 province/territory selections remain unavailable, with a dated explanation. Older sources were found (Alberta 2024, PEI 2025 and the national PHAC/NML 2025 study), but are excluded from this view and retained as historical research for a future timeline. A publication updated in 2026 is not necessarily data about 2026. See the [Canadian source review](data/raw/canada/dengue/README.md) and [archived PHAC study notes](data/raw/phac/dengue/README.md).

Within 2026, each country uses its newest usable dated report while retaining its aggregation and coverage. PAHO wins equal endpoints, with weekly resolution preferred on remaining ties. An alternative accepted 2026 stream can supply a usable value when another stream is missing; details retain the fallback reason. Counts from different streams are not combined, differenced or rescaled into another period. The explicitly labeled US national total aggregates mutually exclusive state/DC rows. Mexican states retain labeled national observations.

The card shows actual reporting dates, the most recent usable data in the saved source snapshot, and its source-check date and supplied cutoff. CDC exports were re-downloaded and matched on December 17, 2026. **Refreshes are not automatic.** Weekly, monthly and year-to-date counts still cover different windows and use source-specific case definitions; sharing the year does not make them synchronized risk measurements. A dated zero does not establish absence of current transmission.

**Learn more** identifies the source, case definition, attribution and terms. See the [WHO notes](data/raw/who/dengue/README.md) and [PAHO notes](data/raw/paho/dengue/README.md). PAHO reuse remains accepted for the confirmed personal/noncommercial use under its documented conditions; commercial use is not cleared.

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

Reporting dates and source links appear in **Learn more**. Preparation notes and snapshot provenance are maintained under `data/raw/`. Simplified map boundaries may omit small territories; dataset coverage does not guarantee a visible polygon. Geographic-code attribution is in [country-codes-README.md](src/data/geography/country-codes-README.md).

## Run locally

Requires Node.js compatible with Vite 8 (Node 20.19+ or 22.12+) and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The prepared JSON snapshots are included, so downloading raw surveillance data is not required to run the app.

```sh
npm run build
npm run preview
npm run lint
node --test scripts/*.test.js
npm run test:mexico
npm run test:shared
npm run test:dengue
```

The Mexico preparation tests require Python 3.

### Loading performance

The app now loads compact, precomputed map snapshots only when their disease is selected. Detailed source records load separately when **Learn more** opens. Mexico's catalog and individual weekly snapshots are also loaded on demand. Loaded resources are cached for reuse within the session, with loading and retry states available in the interface.

The initial production JavaScript bundle decreased from approximately 11.46 MB to 0.66 MB (uncompressed, about a 94% reduction). The production manifest test enforces a 750 KB initial JavaScript budget and checks that surveillance datasets are not statically included in the entry's dependency graph. Deferred datasets still have their own download costs.

`npm run build` automatically regenerates the map snapshots before bundling. To verify the production loading budget, run `node --test scripts/loading-build.test.js` after a build.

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

## Project structure

- `src/components/explorer/`: location search, selection card, map key, Learn more dialog, and GitHub link.
- `src/components/Globe.jsx` and `GlobeLabels.jsx`: globe rendering and navigation.
- `src/components/influenza/`, `mexico/`, and `dengue/`: metric-specific details and controls.
- `src/hooks/`: data selection and globe sizing.
- `src/lib/`: geographic features, observation matching, formatting, and metric helpers.
- `src/lib/surveillance/`: executable shared contracts, catalogs, source adapters, and dengue selection policy.
- `src/data/geography/`: map boundaries, country codes, and geographic attribution.
- `src/data/surveillance/`: prepared surveillance snapshots used as inputs to map preparation.
- `src/data/maps/`: generated compact map snapshots, deferred source details, and weekly Mexico data loaded by the app.
- `data/raw/`: source downloads, samples, and provider-specific provenance notes.
- `docs/`: [project status](docs/project-status.md) and [implemented surveillance contracts](docs/surveillance-contracts.md). The ignored local shared-model design draft is historical planning material.
- `scripts/`: preparation scripts and validation tests.

Built with React, D3, TopoJSON, Codex, and Vite. The GitHub mark comes from [GitHub's Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg), licensed under [MIT](https://github.com/primer/octicons/blob/main/LICENSE). GitHub's mark identifies the repository link and remains a GitHub trademark.

## Project status and roadmap

### Completed milestones

- Interactive globe, disease/location search, map legends, and source-specific details.
- Worldwide influenza surveillance with WHO, CDC, PHAC, and Mexico integrations.
- Shared observation contracts, source adapters, and validation scripts.
- Worldwide dengue surveillance with 162 reported country/territory values and 44 additional US state/DC values for 2026.
- Source attribution, reporting-period evidence, and explicit handling of missing results versus reported zero.
- Loading optimization through compact map snapshots, deferred disease and detail loading, and a production JavaScript budget test.

The targeted interactive two-disease check was completed on December 17, 2026, before the loading optimization. Exact observations, verification scope, and the remaining coverage gaps are recorded in [project status](docs/project-status.md).

### Next milestone: database and backend API

1. Design a PostgreSQL schema that preserves the shared observation contracts, disease and series identities, locations, source metadata, observation periods, ingestion runs, and revisions.
2. Import the existing accepted snapshots and verify that database-backed selections match the current map values, source details, and fallback behavior.
3. Build a backend API serving compact map responses and on-demand details, then connect the frontend while retaining its loading and error handling.

### Future milestones

1. **Automate data updates.** Add repeatable retrieval and source-specific validation, publish accepted updates atomically, expose freshness and failures, and keep the last valid snapshot when an update fails.
2. **Add historical trends.** Introduce a timeline for prior years, time-series charts, and coverage indicators using stored historical observations.
3. **Expand disease and regional coverage.** Add official sources for measles, cholera, COVID-19, and remaining geographic gaps as suitable data and reuse terms are verified.
4. **Add compatible comparisons.** Compare observations only where units, periods, and definitions support the comparison. Side-by-side comparisons and optional bivariate mapping remain future work.
5. **Add optional AI features last.** Introduce natural-language filtering and source-grounded explanations after the data pipeline works. Published measurements must remain traceable to validated evidence.

Run Prettier after changes. Keep interface text free of dot separators.

## License

Original project code and documentation are licensed under the [MIT License](LICENSE), copyright (c) 2026 Christian Palomo.

The project MIT license does not relicense third-party data, assets, or dependencies. These retain their respective copyright notices, licenses, terms of use, and attribution requirements, including when bundled with this project:

- Canadian CCDR dengue study data retains [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), attribution and limited-coverage notices; see the [PHAC source notes](data/raw/phac/dengue/README.md). CDC dengue data retains attribution and non-endorsement notices under [CDC material-use terms](https://www.cdc.gov/other/agencymaterials.html); see the [CDC source notes](data/raw/cdc/dengue/README.md).
- WHO global dengue records are displayed under the [WHO data terms and notice](data/raw/who/dengue/NOTICE.md), with reporting-country attribution. They are not MIT-licensed.
- PAHO dengue report-derived data uses CC BY-NC-SA 4.0, with the original PAHO publication under CC BY-NC-SA 3.0 IGO. This data is not MIT-licensed; see the [PAHO data notice](data/raw/paho/dengue/NOTICE.md).
- Surveillance data from WHO, CDC, PHAC, and Mexico DGE/SISVER, including prepared snapshots and aggregates, remain subject to the applicable source terms. See [Data sources](#data-sources) and the source and provenance notes under `data/raw/`. The project MIT license grants no additional rights to these datasets.
- Map boundaries and other external geographic data retain their original source terms.
- The country-code lookup is derived from mledoze/countries under the ODbL; see its [attribution](src/data/geography/country-codes-README.md) and [license](src/data/geography/country-codes-LICENSE.txt).
- The browser-tab favicon uses [Lucide’s radar icon](https://lucide.dev/icons/radar), adapted with light/dark colors. It retains the [Lucide ISC license notice](public/favicon-LICENSE.txt).
- The GitHub mark retains its [GitHub MIT license notice](public/github-mark-LICENSE.txt) and remains a GitHub trademark.
- Third-party software dependencies retain their own licenses and notices.

Preserve the applicable third-party notices and check the original source terms before redistributing data or assets.
