# Phase 7 — Disease source review

Reviewed: 2026-12-21 (local date).

This is a source-discovery review, not dataset acceptance. Official pages, documented export formats and reporting policies were reviewed; complete exports have not been downloaded, inspected or reconciled. Current nonmissing country counts, mapped subdivision counts, exact file cutoffs, schema stability and reuse clearance for each artifact remain acceptance checks. No new data is published.

## Recommended priority

| Priority | Disease  | Reason                                                                  |
| -------- | -------- | ----------------------------------------------------------------------- |
| 1        | Measles  | Monthly national case classifications and promising US/Canadian reports |
| 2        | RSV      | Strong fit with the existing positivity view; verify global export      |
| 3        | COVID-19 | Excellent download access, but current case reporting is inconsistent   |
| 4        | Mpox     | Country outbreak data; verify current coverage and classification       |
| 5        | Cholera  | Timely outbreak data, but cholera/AWD definitions and gaps need care    |
| 6        | Malaria  | Strong annual datasets, less aligned with a current outbreak map        |

This is a proposed implementation order, not a ranking of disease impact. Reassess after each addition. If the first source fails the acceptance gate, pause and seek owner approval for a different source or disease.

## Candidate evaluation

### Measles — recommended first

- **Global source:** [WHO Immunization Data Portal, provisional measles and rubella data](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data). The portal offers an Excel distribution of cases by country, year, month and final classification (since 2012), plus a separate cases/incidence workbook and monthly analytical update. The [distribution workbook](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/404-table-web-epi-curve-data.xlsx) is linked by the portal; its bytes were not accessible through the research tool.
- **Coverage and freshness:** most member states submit monthly reports, but [WHO's methodology](https://www.who.int/teams/immunization-vaccines-and-biologicals/Immunization-data-and-decision-making/surveillance/monitoring/provisional-monthly-measles-and-rubella-data) warns of a one-to-two-month reporting delay and underascertainment. The newest usable 2026 month and completeness are not yet verified. The annual [WHO/UNICEF JRF series](https://immunizationdata.who.int/global/wiise-detail-page/measles-reported-cases-and-incidence?DISEASE=MEASLES) is a separate historical dataset, not a substitute for current monthly observations.
- **Subnational prospects:** [CDC measles cases and outbreaks](https://www.cdc.gov/measles/data-research/index.html) provides a US jurisdiction table and weekly updated national counts (page updated December 18, 2026; counts through December 17). Separate NYC from New York State and residents from visitors; do not assume nonlisted areas have zero cases. [PHAC weekly monitoring](https://health-infobase.canada.ca/measles-rubella/) offers provincial/territorial and rash-onset displays. The web-extracted PHAC page contained inconsistent dates/template placeholders; verify the actual downloadable data, not scraped fragments. Neither regional source has been accepted.
- **Metric:** start with monthly reported confirmed measles cases, contingent on verifying the workbook's final classification definitions, date basis, mutually exclusive categories and explicit-zero semantics. Do not sum suspected, discarded, rubella or overlapping totals with confirmed cases. CDC year-to-date and PHAC weekly/onset measures must retain distinct definitions and periods; they are not interchangeable with a WHO monthly count.
- **Access/automation:** linked workbook makes repeated retrieval promising without scraping dashboard charts. Confirm stable URL, sheet/header layout, data cutoff, redistribution terms and ability to re-download before scheduling. Use a pinned local artifact first; automate later.
- **Why first:** a count-based global map can reuse much of the dengue presentation and the existing catalog, while providing a meaningful recent surveillance series and future state/province pathways. Starts with one provider rather than multi-source reconciliation.

### RSV

- **Global source:** [WHO integrated respiratory virus surveillance](https://www.who.int/teams/global-influenza-programme/surveillance-and-monitoring/influenza-surveillance-outputs) and [RespiMart](https://www.who.int/tools/RespiMart). The [weekly respiratory updates](https://www.who.int/teams/global-influenza-programme/surveillance-and-monitoring/respiratory-viruses) include RSV and SARS-CoV-2. Country participation and completeness vary; [the RSV-specific dashboard](https://www.who.int/teams/global-influenza-programme/global-respiratory-syncytial-virus-surveillance/rsv-data-reporting-and-outputs) is under revision. Integrated outputs are available, but exact public aggregate RSV fields, country coverage, current cutoff and download route still require verification.
- **Regional source:** [CDC NREVSS respiratory-virus dataset](https://data.cdc.gov/Laboratory-Surveillance/Percent-positivity-of-respiratory-viruses-by-nucle/rgnm-fkqb/about_data) has national, HHS-region and state records via a machine-readable service. State RSV/SARS-CoV-2 positivity is a three-week moving average, not raw weekly positivity. Canadian respiratory surveillance is another prospect; confirm RSV-specific fields and province coverage.
- **Metric:** weekly specimen positivity where a valid denominator exists; detections, smoothed percentages, sentinel sampling and hospitalizations are distinct measures. Do not infer prevalence from test positivity.
- **Automation:** high potential for CDC's structured exports and WHO aggregate exports if the RSV columns and access/reuse terms are confirmed. WHO's respiratory surveillance data policy needs source-specific review; never acquire or publish patient-level data merely because RespiMart collects it.

### COVID-19

- **Global source:** [WHO COVID-19 statistical downloads](https://data.who.int/dashboards/covid19/data) provide country/territory weekly cases and deaths by report date, updated weekly with corrections to earlier weeks; daily reporting is mainly historical. Downloads are directly linked. [WHO cases methodology](https://data.who.int/dashboards/covid19/cases/) documents changed reporting frequencies and countries that no longer report. Geographic reach of the historical dataset is not evidence of current coverage.
- **Regional sources:** [CDC wastewater sample dataset](https://data.cdc.gov/Public-Health-Surveillance/CDC-Wastewater-Data-for-SARS-CoV-2/j9g8-acpt/about_data) has OData/export access; [state/territory wastewater](https://www.cdc.gov/wastewater/respiratory-viruses/state.html) is updated weekly. NREVSS is also a prospect for regional laboratory positivity. Neither wastewater nor positivity is a regional case count.
- **Metric:** if report-date weekly case counts prove sufficiently interpretable, use them as such; otherwise assess SARS-CoV-2 test positivity or hospitalization as a separate metric. Negative retrospective corrections require explicit revision handling, not clamping to zero. No assumption of daily or complete reporting.
- **Automation:** strong for direct statistical releases and structured CDC services, but coverage/revision validation is essential. The data.who.int default CC BY 4.0 terms have additional conditions and source exceptions; verify the specific download.

### Mpox

- **Global source:** [WHO Global Mpox Trends](https://worldhealthorg.shinyapps.io/mpx_global/) has a data-download section, documented in [WHO's response report](https://cdn.who.int/media/docs/default-source/documents/health-topics/monkeypox/who-s-response-to-the-global-mpox-outbreak-donor-report-august-2025-september-2025.pdf). [WHO's 2026 epidemiology presentation](https://cdn.who.int/media/docs/default-source/crs-crr/who-epiwin-mpox-2026---slide-deck---final.pdf) documents historical country reporting and monthly trends through August 2026, not the current export cutoff. A [dataset catalog](https://catalog.midasnetwork.us/collection/360) describes CSV country data and DRC province/health-zone detail; verify actual public exports with WHO before relying on this secondary description.
- **Regional sources:** WHO regional situation reports and [CDC weekly notifiable-disease tables](https://stacks.cdc.gov/view/cdc/265306) provide jurisdiction data, but check suppression, exact geographic fit and availability of a repeatable structured export.
- **Metric:** monthly confirmed cases first; probable, suspected, clade-specific counts and deaths are separate. [WHO situation report methodology](https://cdn.who.int/media/docs/default-source/documents/emergencies/mpox-multi-country-external-situation-report-no.-46.pdf) notes suspected totals can overlap confirmed counts and reporting methods differ.
- **Automation:** moderate. Dashboard CSV export is promising; verify stable acquisition route, the latest actual release cadence, revision policy and dashboard-specific reuse permissions. Do not equate absence of a report or clade with zero cases.

### Cholera

- **Global sources:** [WHO cholera surveillance](https://www.who.int/emergencies/surveillance/cholera-cases-and-deaths) links annual country observations since 2000 and the [global cholera/AWD dashboard](https://who-global-cholera-and-awd-dashboard-1-who.hub.arcgis.com/). [GTFCC](https://www.gtfcc.org/about-cholera/cholera-trends/) documents monthly updates for the current-year dashboard. WHO's [June 2026 surveillance presentation](https://cdn.who.int/media/docs/default-source/crs-crr/cholera-in-2026_a-global-overview.pdf) documents country downloads and variable coverage.
- **Coverage:** outbreak reporting emphasizes affected countries and is not a complete synchronized global census. National bulletins and WHO regional reports are prospects for subdivisions, but no standardized worldwide subnational observation export was verified. Some country reports cover only selected areas.
- **Metric:** suspected/confirmed cholera and acute watery diarrhoea (AWD) require explicitly distinct definitions. Do not label an AWD count as confirmed cholera; do not inflate a partial-area result into a national total. WHO distinguishes absence of reporting from an explicit annual zero.
- **Automation:** moderate if a supported ArcGIS feature service or direct download with clear terms can be confirmed; otherwise use validated periodic manual downloads. Annual reports cannot masquerade as current-month data.

### Malaria

- **Global source:** [World Malaria Report 2026](https://www.who.int/teams/global-malaria-programme/reports/world-malaria-report-2026), released December 9, 2026, draws on 2025 data from 80 endemic countries/areas. Its [data explorer](https://www.who.int/teams/global-malaria-programme/world-malaria-report-data-explorer) advertises 109 countries/areas across indicators, data from 2000–2025, CSV exports and Excel annexes. Indicator coverage varies; neither figure is a count of current case observations.
- **Regional prospects:** national malaria programmes may publish district or provincial surveillance. No harmonized current subnational case export was verified; the [WHO Malaria Threats Map](https://www.who.int/teams/global-malaria-programme/surveillance/malaria-threats-map) concerns biological threats such as resistance, not case counts.
- **Metric:** source-reported cases versus model-estimated burden and incidence are distinct; incidence requires the documented population at risk. If estimates are added later they must be labeled as estimates, including uncertainty where supplied.
- **Automation:** good for annual annexes/CSV downloads but refreshed annually, not suitable for pretending to show 2026 current cases. Defer until a current-source candidate is verified or the product explicitly supports labeled historical annual views.

## Reuse requirements (all candidates)

- [WHO general dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) permit certain public-health uses, retain copyright, require attribution, and restrict modifications beyond minimal publication styling without prior authorization. Confirm the actual workbook/dashboard license and whether parsing, selecting, mapping, bundling and redistribution are permitted; obtain permission if required. Noncommercial intent alone does not resolve modification restrictions.
- [data.who.int terms](https://data.who.int/about/data/terms-and-conditions) specify CC BY 4.0 by default with additional terms, unless otherwise indicated. Do not apply this automatically to other WHO portals, partner datasets or emergency releases. WHO publications often have [different noncommercial/share-alike terms](https://www.who.int/about/policies/publishing/copyright).
- [CDC material terms](https://www.cdc.gov/other/agencymaterials.html) generally permit reuse of federal public-domain materials, with exceptions for state, third-party and contractor content. Verify each dataset and retain attribution and non-endorsement.
- [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada/) permits reuse and adaptation of covered information with attribution, subject to exclusions. Confirm applicability to the PHAC export and third-party content.
- No acceptance or legal clearance has been established for any new source. Record source-specific terms, citation, country attribution, retrieval date, adaptation permissions and notices before publishing raw or processed data in Git, static bundles or APIs. Obtain clarification/permission if needed; reject or defer when uncertain. Data never inherit the repository MIT license.

## Initial scope proposed for approval

Owner approved the initial scope on December 23, 2026. See the [Phase 7.2 acquisition notes](../data/raw/who/measles/README.md) for the current acceptance status; approval of scope is not approval of the dataset.

Only WHO national monthly measles observations first, with a single unambiguous case-count metric, no new chart/selector, and no user-facing entry until accepted map and detail snapshots plus a compatible view are ready. Prefer one shared, closed reporting month with sufficient verified coverage rather than silently mixing months. Keep 2026-only current-view policy for this initial integration; revisit the policy explicitly for later years rather than treating retrieval year as observation year. Verify missing/zero semantics before selecting a coverage rule. Regional reports are a subsequent subphase; if their definition, period or geography is incompatible, keep them separate or defer. The detailed numbered workflow is in the [roadmap](roadmap.md#phase-7--expand-disease-coverage-in-progress).
