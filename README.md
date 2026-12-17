# Outbreak Tracker

Explore influenza surveillance around the world on an interactive globe. Find a country, state, or province, see its reported percentage, and open **Learn more** for dates, sources, and context.

## Using the globe

- Drag to rotate and scroll or double-click to zoom.
- Click an area to focus on it, or use **Find a location** to search by name. Press Enter to select the first match, or Tab to reach other results.
- The glass card shows the selected area's name, percentage, and a short explanation.
- The bottom-left key explains the colors. Gray means no usable data; 0% is a valid result.
- Open **Learn more** for observation dates, reporting sources, denominator details, and the separate Mexico metric.

Influenza is currently the only connected disease. Other disease-search entries do not yet have data.

## Understanding the percentages

**Worldwide test positivity** is the share of reported surveillance specimens positive for influenza. It is not the percentage of residents infected or a measure of your personal infection risk. Testing practices, surveillance populations, and reporting dates differ across sources.

US states use CDC clinical laboratory data, and Canadian provinces and territories use PHAC FluWatch+ data automatically. Other locations use WHO national observations. Where local data is unavailable, the app uses an available national observation and identifies that fallback in the details. A national value displayed on a state or province is not a measurement specific to that region.

The default dates come from saved data snapshots. For WHO, CDC, and PHAC, the app chooses the newest week reaching at least 90% of the best geographic coverage across that source's last 12 available weeks. This is an app heuristic, not an official completeness rating. Missing WHO records fall back to another source for the same week, then the latest usable earlier observation within the loaded history. **The app does not fetch live updates automatically**, and the map can combine different reporting dates.

WHO positivity uses positive plus negative results as the preferred denominator, with processed specimens as a fallback. CDC and PHAC use positive detections divided by reported tests/specimens. Source details retain the actual denominator and date. CDC's New York series excludes New York City, so it is not used to represent the entire state.

### Mexico's separate metric

In **Learn more**, select **Mexico confirmed share of classified USMER cases**. This view covers Mexican states and uses a separate blue scale. Choose outpatient, hospitalized, or pooled cases and a symptom-onset week.

The percentage is confirmed influenza cases divided by confirmed plus negative classifications in the USMER surveillance data. Suspected, invalid, and unprocessed classifications are excluded. This is a case-classification share, not verified specimen test positivity or population prevalence. Patient settings have different sampling practices, so pooling them changes the population being measured. National positivity is never substituted into this metric. Recent records are provisional.

## Data sources

| Coverage                           | Source                                                                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Worldwide national observations    | [WHO FluNet](https://www.who.int/teams/global-influenza-programme/surveillance-and-monitoring/influenza-surveillance-outputs) |
| US states                          | [CDC FluView Interactive](https://gis.cdc.gov/grasp/fluview/fluportaldashboard.html)                                          |
| Canadian provinces and territories | [PHAC FluWatch+](https://health-infobase.canada.ca/respiratory-virus-surveillance/explore.html)                               |
| Mexican state case classifications | [Mexico DGE / SISVER open data](https://www.gob.mx/salud/documentos/datos-abiertos-152127?idiom=es)                           |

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
```

The Mexico preparation tests require Python 3.

## Refreshing datasets

Follow each source's notes under `data/raw/` before replacing a snapshot, then run the matching preparation command:

```sh
npm run prepare:flunet
npm run prepare:cdc
npm run prepare:phac
npm run prepare:mexico
```

These scripts validate and transform local downloads; they are not live data-fetch commands. Preserve source attribution and download dates, inspect the output, and run the relevant tests before publishing. Mexico preparation emits aggregates rather than patient-level records.

## Project structure

- `src/components/explorer/`: location search, selection card, map key, Learn more dialog, and GitHub link.
- `src/components/Globe.jsx` and `GlobeLabels.jsx`: globe rendering and navigation.
- `src/components/influenza/` and `mexico/`: metric-specific details and controls.
- `src/hooks/`: data selection and globe sizing.
- `src/lib/`: geographic features, observation matching, formatting, and metric helpers.
- `src/data/geography/`: map boundaries, country codes, and geographic attribution.
- `src/data/surveillance/`: prepared surveillance snapshots consumed by the app.
- `data/raw/`: source downloads, samples, and provider-specific provenance notes.
- `docs/`: architecture and implementation plans, including the [shared data model](docs/shared-data-model.md).
- `scripts/`: preparation scripts and validation tests.

Built with React, D3, TopoJSON, Codex, and Vite. The GitHub mark comes from [GitHub's Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg), licensed under [MIT](https://github.com/primer/octicons/blob/main/LICENSE). GitHub's mark identifies the repository link and remains a GitHub trademark.

## Future implementations

The goal is a multi-disease tracker where users can search for a disease and explore verified observations with clear units, dates, coverage, and sources. Influenza is currently connected; dengue is the next disease to validate switching.

1. **Implement the shared data model.** Turn the [design draft](docs/shared-data-model.md) into machine-readable disease, metric, location, source, and observation contracts. Adapt the four influenza formats while preserving current values, selection behavior, and fallback labels.
2. **Connect dengue and verify disease switching.** Obtain country-level PAHO observations with explicit reporting periods and definitions, then add an adapter and validation. The [source notes](data/raw/paho/dengue/README.md) now include an accepted country table for personal/noncommercial use; the initial Tableau exports remain regional aggregates. Switching diseases must update data, units, legends, formatting, dates, and source details together. Preserve missing data separately from zero; do not apply influenza percentage scales to counts or incidence.
3. **Add a database and API.** Store accepted observations, source metadata, ingestion runs, historical values, and revisions in PostgreSQL. Serve compact map responses or JSON snapshots.
4. **Automate data updates.** Add repeatable retrieval and source-specific validation, publish accepted updates, expose freshness and failures, and keep the last valid snapshot when an update fails.
5. **Expand coverage and trends.** Add official sources and diseases, historical views, coverage indicators, and comparisons where measurement definitions are compatible. Recognizing a disease in search does not imply data is available.
6. **Add optional AI features last.** Introduce natural-language filtering, source-grounded explanations, and controlled discovery after the data pipeline works. AI can assist development and source research now; published measurements must remain traceable to validated evidence.

The current checkpoint and next concrete task are recorded in [project status](docs/project-status.md).

## License

Original project code and documentation are licensed under the [MIT License](LICENSE), copyright (c) 2026 Christian Palomo.

The project MIT license does not relicense third-party data, assets, or dependencies. These retain their respective copyright notices, licenses, terms of use, and attribution requirements, including when bundled with this project:

- WHO global dengue records are displayed under the [WHO data terms and notice](data/raw/who/dengue/NOTICE.md), with reporting-country attribution. They are not MIT-licensed.
- PAHO dengue report-derived data uses CC BY-NC-SA 4.0, with the original PAHO publication under CC BY-NC-SA 3.0 IGO. This data is not MIT-licensed; see the [PAHO data notice](data/raw/paho/dengue/NOTICE.md).
- Surveillance data from WHO, CDC, PHAC, and Mexico DGE/SISVER, including prepared snapshots and aggregates, remain subject to the applicable source terms. See [Data sources](#data-sources) and the source and provenance notes under `data/raw/`. The project MIT license grants no additional rights to these datasets.
- Map boundaries and other external geographic data retain their original source terms.
- The country-code lookup is derived from mledoze/countries under the ODbL; see its [attribution](src/data/geography/country-codes-README.md) and [license](src/data/geography/country-codes-LICENSE.txt).
- The browser-tab favicon uses [Lucide’s radar icon](https://lucide.dev/icons/radar), adapted with light/dark colors. It retains the [Lucide ISC license notice](public/favicon-LICENSE.txt).
- The GitHub mark retains its [GitHub MIT license notice](public/github-mark-LICENSE.txt) and remains a GitHub trademark.
- Third-party software dependencies retain their own licenses and notices.

Preserve the applicable third-party notices and check the original source terms before redistributing data or assets.

Shared model progress: executable contracts and all four influenza adapters are implemented.
Dengue now displays WHO and PAHO country reports together on one worldwide map.
There are 161 country/territory values available at once; places without a usable
report stay gray. The card shows each country's actual weekly or monthly reporting
period, and **Learn more** identifies its source, definition and license. Counts
are not rescaled or added together; reporting periods vary, so colors are not a
synchronized comparison of risk. This is a downloaded snapshot, not a live feed.
See the [WHO source notes](data/raw/who/dengue/README.md), [PAHO source notes](data/raw/paho/dengue/README.md),
and [implementation status](docs/surveillance-contracts.md).
Run `npm run test:dengue` and `npm run test:shared` for validation.
