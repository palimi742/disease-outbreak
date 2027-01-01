# Phase 9 national disease preview

Reviewed December 29, 2026. Run `npm run dev:national` with the original [FluNet CSV](../data/raw/who/flunet/README.md) and [December classification workbook](../data/raw/who/measles/README.md) in their documented locations. The local extract at `data/raw/national/downloads/2026-12-29-expanded.json` contains four sets of transcribed country counts from the reports below. It is ignored by Git. All three inputs are checksum pinned. A fresh download can differ and requires review. Ordinary development and builds need none of these files.

The preview adds 12 searchable entries to the existing three. Run `npm run verify:national` to check the real source files, catalog, map loading and rendered details in memory. It builds the catalog, maps and deferred details in memory. Only the local development server serves these 25 preview resources. The selected periods are fixed for review and will not advance automatically.

## Country coverage

Every numeric code in the 249-entry country and territory lookup has a searchable outline. Kosovo is separately linked to the FluNet code XKX. Map coverage and reporting coverage differ. Countries without a usable value stay unavailable. Selecting a subdivision does not copy a national result into the subdivision.

The [WHO monthly classification workbook](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data) supplies the latest available 2026 month per country for rubella. Original totals must reconcile to their three classifications. The map contains 78 reports including one explicit zero.

For [WHO FluNet](https://www.who.int/tools/flunet), select the latest usable completed ISO week per country in 2026 through week 50. In a tie, prefer sentinel, then non-sentinel, then unspecified surveillance. Keep one stream and show its actual dates and setting on the card, tooltip and details. Different periods and testing settings limit comparisons. The dated reports do not establish current transmission.

Remove exact duplicates and reject conflicting country, week and setting records. Divide RSV detections by specimens processed for RSV and multiply by 100. Exclude missing counts, zero denominators and numerators exceeding denominators. The map contains 92 RSV percentages, including 45 zero values. Exclude the four separately reported UK nations (X09 through X12) from national selection. Never impute a UK total.

## Additional preview series

The six detection series use the same weekly selection rule as RSV. Original counts in specimens tested primarily for influenza do not establish numbers of infected people. Testing volumes vary. HUMAN_CORONA excludes SARS-CoV-2.

| FluNet field  | Search entry              | Mapped reports | Literal zeros |
| ------------- | ------------------------- | -------------: | ------------: |
| ADENO         | Adenovirus                |             53 |            31 |
| BOCA          | Human bocavirus           |             44 |            34 |
| HUMAN_CORONA  | Other human coronaviruses |             45 |            32 |
| METAPNEUMO    | Human metapneumovirus     |             52 |            34 |
| PARAINFLUENZA | Parainfluenza             |             50 |            31 |
| RHINO         | Rhinovirus                |             49 |            26 |

The following country counts were extracted on December 29. The checksum covers the local transcription. Country counts and sums are checked separately. Unlisted countries remain unavailable.

| Source                                                                                                                                                                | 2026 coverage                                               | Mapped reports |     Sum |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------: | ------: |
| [WHO Weekly Epidemiological Record, Table 1](https://www.who.int/publications/journals/weekly-epidemiological-record/wer101-48)                                       | Cholera and acute watery diarrhoea, January 1 to October 25 |             29 | 340,233 |
| [WHO mpox report 68, page 1](https://cdn.who.int/media/docs/default-source/_sage-2026/multi-country-outbreak-of-mpox--external-situation-report_68.pdf?download=true) | June only, five highest reported country counts             |              5 |     834 |
| [ECDC West Nile surveillance](https://www.ecdc.europa.eu/en/public-health-events/2026-evd-00025/2026-12-11)                                                           | EU/EEA and candidate countries through December 2           |             20 |   2,070 |
| [PAHO yellow fever alert, page 1](https://www.paho.org/sites/default/files/2026/12/10dec2026pheyellowfeveralertfinalen0.pdf)                                          | Americas, confirmed human cases in weeks 1–47               |              6 |     111 |

The mpox subtotal covers five of 33 reporting countries, drawn from the global June table only. West Nile includes 1,924 locally acquired human cases in 15 EU/EEA countries and 146 in five candidate countries. The remaining two sums match their source totals. Cholera definitions differ by country. Afghanistan and Myanmar report AWD. Pakistan includes suspected cholera and AWD. Yemen has partial geographic coverage from week 18. The yellow fever calendar uses the shared PAHO week helper. Only case counts were extracted.

## Regional preview

Added December 30, 2026. Two more local inputs are required for this mode. The checksum-pinned West Nile transcription lives at `data/raw/national/downloads/2026-12-29-west-nile.json`. The [DGE archive](../data/raw/dge/influenza/README.md) lives at `data/raw/dge/influenza/datos-abiertos-2026-12-14.zip`. Both stay outside Git. The server adds aggregate observations in memory after assembling the national catalog. No individual DGE records enter the map or details.

Zoom in or search for a subdivision. Missing rows stay blank. The following 2026 counts start January 1 and have different cutoffs.

| West Nile source                                                                                                     | Through     | Coverage                                                                          |
| -------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| [CDC ArboNET](https://www.cdc.gov/west-nile-virus/data-maps/current-year-data.html)                                  | December 15 | 2,028 human disease cases nationally, reconciled to 46 states and DC by residence |
| [Quebec](https://www.quebec.ca/sante/problemes-de-sante/a-z/virus-du-nil-occidental-vno/professionnels/surveillance) | December 12 | 53 confirmed and zero probable human cases                                        |
| [Manitoba](https://www.gov.mb.ca/health/wnv/stats.html)                                                              | October 22  | 20 human cases                                                                    |

The two provincial reports do not establish a Canadian total. Residence does not establish where someone acquired an infection. ECDC counts use a local acquisition definition.

Mexico uses a separate blue scale for cumulative detections through December 13 by symptom onset and state of residence across all settings. Count each record once per group across primary and coinfection PCR results. Only states with detections appear because testing coverage varies. The combined enterovirus and rhinovirus code cannot isolate rhinovirus. The file cannot establish the RSV-specific testing denominator used for WHO positivity.

| Virus group               | DGE codes      | States | Detections |
| ------------------------- | -------------- | -----: | ---------: |
| Adenovirus                | 7              |     31 |        449 |
| Bocavirus                 | 37             |     28 |        268 |
| Other human coronaviruses | 22, 23, 25, 26 |     31 |        581 |
| Metapneumovirus           | 29             |     30 |        600 |
| Parainfluenza             | 8, 9, 10, 32   |     32 |        852 |

## Next sources

Use the [earlier source review](phase-7-source-review.md) for COVID-19, mpox, cholera and malaria. Investigate pertussis, polio and yellow fever in the [WHO immunization portal](https://immunizationdata.who.int/). The annual reporting series runs through 2025. Verify each disease's specific export and calendar before inclusion. For [tuberculosis](https://www.who.int/teams/global-tuberculosis-programme/data), distinguish country notifications from modeled burden estimates. These candidates have no accepted extracts here.

## Release boundary

Review the [WHO terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions), dataset-specific attribution and the calculated RSV measure before public distribution. Confirm the selected periods, inspect search, switching and details in a browser, and build a reviewed public projection. Keep source files and private bundles out of Git and public imports. Revalidate the PHAC promotion baseline before expanding the production catalog. No scheduled jobs or hosted database changes are part of this preview.

## Phase 9.1 US respiratory regions

The local candidate uses the existing checksum-pinned `data/raw/national/downloads/nrevss-20261230.csv` from [CDC NREVSS](https://data.cdc.gov/d/rgnm-fkqb). The selected MMWR week covers December 6–12, 2026. CDC posted the rows on December 28. Use the raw weekly Detections field. Exclude moving averages and individual subtype rows. Regional HMPV has an empty subtype while its national row uses Combined Type.

| Series                    | Regional subtype | Regions | Regional sum | National |
| ------------------------- | ---------------- | ------: | -----------: | -------: |
| HCOV excluding SARS-CoV-2 | Combined Type    |      10 |        1,074 |    1,074 |
| HMPV                      | Empty            |      10 |          532 |      532 |
| PIV                       | Combined Type    |      10 |          783 |      783 |

The map merges state and DC boundaries according to [HHS membership](https://www.hhs.gov/ohrp/education-and-outreach/educational-collaboration-with-ohrp/ohrp-educational-events-by-hhs-region/index.html). Territories have separate atlas entries. The file does not identify individual contributing territories in each regional total. Preserve the complete CDC value and avoid assigning it to any member jurisdiction. Keep the existing [CDC attribution and reuse terms](https://www.cdc.gov/other/agencymaterials.html).

## January 1 local candidate

Run `npm run prepare:national-release` followed by `npm run audit:coverage` and `npm run verify:national`. The ignored `data/raw/national/downloads/international-20270101.json` contains the 17 transcribed observations below. The preparation script verifies the transcription checksum. It does not download or reproduce source documents. Ordinary builds and the original three public static maps do not require private inputs.

The candidate has 63 bundles, 1,308 reported values, one suppressed record, 15 diseases and 134 resources. The owner has not approved publication. The existing 42 December bundles are unchanged. The protected baseline digest is computed over the full set of December resources, not just the number of diseases.

### Phase 9.2 and 9.3

The [DGE archive and dictionary](../data/raw/dge/influenza/README.md) identify RSV, RSV A and RSV B with codes 11, 20 and 21. Code 28 combines enterovirus and rhinovirus. Check both PCR fields once per record and group. The January 1 to December 13 symptom-onset window yields 3,748 RSV and 2,996 combined detections across 32 states of residence. Retain WHO country measurements. No RSV test denominator is available. Keep DGE attribution and confirm the applicable [open-data terms](https://www.gob.mx/salud/datos-abiertos-152127) for this extract before publication.

[CDC NREVSS](https://data.cdc.gov/d/rgnm-fkqb) reports 4,534 US combined RV/EV detections in 28,250 tests for December 6–12. The ten regional rows have blank subtype and sum to the national Combined Type row. They do not establish state totals. The [CDC attribution policy](https://www.cdc.gov/other/agencymaterials.html) applies. Keep these counts separate from WHO rhinovirus. The [PHAC provincial table](https://health-infobase.canada.ca/respiratory-virus-surveillance/explore.html) requires a verified combined field. The saved week 49 extract lacks it. The earlier provincial extract is influenza-only. Do not infer provincial observations from a national value.

### Phase 9.4 international evidence

| Source and scope                                                                                    | Reporting period in 2026                    | Selected facts and limits                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [WHO African Region DON637](https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON637) | January 1 to each country cutoff            | Confirmed yellow fever in Burkina Faso 48 through December 2, Côte d’Ivoire 59 through December 14, Ghana 27 through November 30 and South Sudan 11 through December 13. Six other countries lack individual cutoffs. The selected subtotal of 145 does not replace the regional 164.                                        |
| [Hong Kong CHP](https://www.chp.gov.hk/en/statistics/data/10/26/43/7120.html?f=13)                  | January through November, as of December 10 | 38 mpox notifications and explicit zeros for cholera, rubella, West Nile virus infection and yellow fever. December is blank. Exclude congenital rubella syndrome.                                                                                                                                                           |
| [KDCA PHWR 19(23)](https://www.kdca.go.kr/bbs/gyeongbuk/178/307818/download.do)                     | South Korea week 24, June 7–13              | Sentinel percentages for bocavirus 11.3%, parainfluenza 25.9%, RSV 0.3%, metapneumovirus 10.7% and coronavirus 3.6%. SARS-CoV-2 is separate. Use the single-week row. Do not infer counts. The notification table reports one mpox notification and zeros for cholera and rubella. These historical figures are provisional. |
| [Singapore CDA week 51](https://www.cda.gov.sg/resources/weekly-infectious-diseases-bulletin-2026/) | December 20–26                              | Excluded. [CDA terms](https://www.cda.gov.sg/terms-of-use/) restrict redistribution without permission.                                                                                                                                                                                                                      |

Credit the Hong Kong SAR Government, Department of Health and [DATA.GOV.HK](https://data.gov.hk/en-data/dataset/hk-dh-chpsebcdd-number-of-notifications-for-notifiable-infectious-diseases) and retain their ownership notice under the [portal terms](https://data.gov.hk/en/terms-and-conditions). KDCA’s [journal notice](https://www.kdca.go.kr/bbs/chungcheong/142/293619/download.do#page=2) identifies CC BY 4.0. Attribute the original figures and translated labels. Only individual reported facts are used from the WHO news item. No permission to reproduce the article, tables or graphics is claimed. Review [WHO copyright conditions](https://www.who.int/about/policies/publishing/copyright) and the specific publication before redistribution. No third-party data is relicensed as project code.

### Coverage and scale audit

Each cell counts national reports / distinct regional locations with numeric reports, including explicit zero. Counts are coverage indicators, never disease totals. Antarctica has no selected reports. The ignored `coverage-audit.json` records dates, sources, metric limitations, gaps and suppression across all 250 atlas entries. A missing selection does not establish that no report exists. Four non-atlas FluNet codes X09–X12 remain unassigned in the influenza audit. Mexico influenza includes direct state detail reports at the default week, with settings counted once per state. The Canadian and US measles inventory includes source jurisdictions that may lack a matching polygon.

| Disease                   | Africa |  Asia | Europe | North America | Oceania | South America |
| ------------------------- | -----: | ----: | -----: | ------------: | ------: | ------------: |
| Adenovirus                |    4/0 |  17/0 |    0/0 |         17/42 |     5/0 |          11/0 |
| Human bocavirus           |    2/0 |  16/0 |    0/0 |         15/28 |     3/0 |           9/0 |
| Cholera and AWD           |   21/0 |   9/0 |    0/0 |          2/51 |     0/0 |           0/0 |
| Dengue                    |   48/0 |  30/0 |   45/0 |         10/44 |    20/0 |           9/0 |
| Other human coronaviruses |    4/0 |  15/0 |    0/0 |         17/51 |     3/0 |           8/0 |
| Influenza                 |   40/0 |  49/0 |   37/0 |         22/86 |     8/0 |          13/0 |
| Measles                   |   41/0 |  42/0 |   26/0 |         15/65 |     3/0 |           8/0 |
| Human metapneumovirus     |    4/0 |  18/0 |    0/0 |         17/51 |     4/0 |          11/0 |
| Mpox                      |    3/3 |   2/0 |    2/0 |          3/77 |     0/1 |           0/0 |
| Parainfluenza             |    3/0 |  17/0 |    0/0 |         17/42 |     4/0 |          11/0 |
| Rhinovirus                |    4/0 |  15/0 |    0/0 |         17/42 |     5/0 |           9/0 |
| RSV                       |    7/0 |  18/0 |   36/4 |         17/84 |     4/0 |          12/0 |
| Rubella                   |   46/0 | 27/47 |    6/0 |          1/51 |     1/0 |           0/0 |
| West Nile virus           |    0/0 |   2/0 |  19/66 |          1/49 |     0/0 |           0/0 |
| Yellow fever              |    4/0 |   1/0 |    0/0 |          1/50 |     0/0 |          6/16 |

Nonlinear legends retain exact values on cards. Four equal color intervals use five labeled thresholds. Reported zero receives the lightest swatch. Missing reports are gray. Yukon mpox is suppressed and shown separately. Compare periods and source definitions before interpreting differences. Visible counts are not population rates.

### Additional disease review

| Candidate                                                                                                                                                                               | Decision                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [COVID-19](https://data.who.int/dashboards/covid19/data)                                                                                                                                | Review weekly reporting continuity first. Do not treat a missing report as zero or mix cases with positivity. |
| [Malaria](https://www.who.int/teams/global-malaria-programme/reports/world-malaria-report-2026)                                                                                         | Annual burden estimates belong in a dated annual view separate from surveillance notifications.               |
| [Tuberculosis](https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/tb-reports/global-tuberculosis-report-2026/tb-diagnosis-and-treatment/2-1-case-notifications) | Preserve annual notification definitions and distinguish modeled incidence.                                   |
| [Pertussis](https://immunizationdata.who.int/global/wiise-detail-page/pertussis-reported-cases-and-incidence/)                                                                          | Annual joint reporting can support historical comparisons after country-level completeness checks.            |
| [Polio](https://polioeradication.org/about-polio/polio-this-week/)                                                                                                                      | Evaluate weekly case series separately by virus type. Exclude environmental detections from human counts.     |

These are research candidates only. Do not enable search entries until the reporting contract, source extract and reuse review are complete.

## Selected production release preparation (December 30)

The project owner confirmed the intended reuse of the selected reported values, with no changes to original figures. This is an owner-reviewed extraction decision, not a claim of additional written authorization. Source dates remain unchanged. Calculations are labeled in the UI and retain available RSV test counts; the US state three-week averages are separate source-reported percentages. Mexico's grouped PCR detections and New York's combined counts retain their documented aggregation methods.

- [WHO dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) permit public-health use and extraction with attribution, and require authorization for changes beyond minimal formatting. The owner accepts the selected-extract interpretation previously used for WHO Measles. No explicit WHO authorization for derived measures is claimed; calculated ratios remain independently identified, with original counts preserved.
- [CDC agency-material terms](https://www.cdc.gov/other/agencymaterials.html), [PHAC respiratory dataset](https://open.canada.ca/data/en/dataset/5469834f-a096-4cca-a2fd-a121cf905804), [ECDC reuse notices](https://www.ecdc.europa.eu/en/ecdc-intellectual-property-notices), [PAHO publication terms](https://www.paho.org/en/publications/permissions-and-licensing) and [NSW Health copyright](https://www.health.nsw.gov.au/pages/copyright.aspx) provide the applicable reuse and attribution basis for those sources. The project does not relicense third-party data under MIT. PAHO materials retain noncommercial share-alike terms.
- Other public authority sources use selected numeric reports with source links, original dates, a nonendorsement notice and the owner's confirmed factual-data reuse decision. Separate dataset-specific permissions were not independently established for every authority.

Run `npm run prepare:national-release` on the machine with the checksum-pinned inputs. It creates an ignored `data/raw/national/downloads/selected-release.json`, comprising selected aggregate observations and validated metadata. The December 30 release contained 42 bundles and 1,186 observations. See the January 1 candidate above for current local totals. The composed catalog has 15 diseases and 134 resources. The existing 109 non-catalog resources are unchanged. Raw surveillance archives and case-level data never enter the release.

The frontend supports the expanded hosted catalog and worldwide geography. Ordinary static builds still use the original three-disease baseline and need no private files. The explicit release command extends the Neon serving database through the existing transaction importer. It guards against a changed baseline and preserves the private PHAC development workflow. Do not run the ordinary baseline synchronization against an expanded target; its baseline guard should reject the operation.

### Hosted release procedure

From the project terminal, run:

```sh
npm run prepare:national-release
npm run test:national-release
npm run lint
npm run build
```

Commit and push the reviewed code, and confirm Vercel deployed it with the existing hosted API configuration. Use the isolated schema integration test on Neon development to check the import and replay without disturbing PHAC's archival or serving data:

```sh
npm run test:db:national-release:neon
```

For an explicit production release, review the read-only plan:

```sh
node --env-file=.env.neon-production database/national-release-run.js plan
```

Confirm the expected production target, 15 diseases, 134 snapshots and the selection digest. When ready, publish using the exact selection digest printed by the plan (assign it to the shell variable `SELECTION_DIGEST` first):

```sh
node --env-file=.env.neon-production database/national-release-run.js publish "$SELECTION_DIGEST"
npm run verify:api -- https://disease-outbreak-nu.vercel.app hosted --national-release
```

A baseline mismatch requires reconciling the live release first. No new production snapshot is published by the planning command. The normal API verification continues to check the pinned three-disease baseline unless the national-release flag is supplied. The scheduled PHAC private development workflow is unchanged; any future production measles promotion must be adapted to preserve the expanded catalog rather than promote its original 110-resource baseline.

## Production feedback and next source review (December 30)

The owner confirmed the expanded live website works after publication. The following concerns remain open and are tracked in the [Phase 9 follow-up TODOs](roadmap.md#phase-9-follow-up-todo--data-coverage). The observations below are from the owner's hosted browser review, not a completed independent source audit.

| Disease or group                                | Observed issue                                                                                  | Next review                                                                                                       |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Cholera and acute watery diarrhoea              | Sparse reporting coverage                                                                       | Seek additional official country and subdivision reports.                                                         |
| Human bocavirus                                 | Sparse reporting coverage                                                                       | Investigate additional laboratory surveillance sources.                                                           |
| Other human coronaviruses                       | US regional reports missing; the weekly scale tops out at 8 while Québec displays 45 detections | Seek US regional sources and recalibrate the count scale.                                                         |
| Rhinovirus                                      | No Canadian or Mexican subdivision reports; US national coverage also missing in the screenshot | Investigate official reporting at each geographic level and distinguish combined rhinovirus/enterovirus measures. |
| Human metapneumovirus and parainfluenza         | Low scale ceilings obscure differences in reported counts                                       | Review source distributions, regional availability and scale limits.                                              |
| RSV                                             | Many very pale map colors; Mexico unavailable                                                   | Investigate Mexican reports and improve contrast without changing the reported metric.                            |
| Mpox, rubella, West Nile virus and yellow fever | Limited international coverage                                                                  | Review other continents for verified national and regional reports.                                               |

For each candidate, record the original source, retrieval and reporting dates, geographic level, case or laboratory definition, availability of explicit zeros, suppression rules, comparability and reuse conditions. A blank map region does not establish that there were no cases. Do not copy a national value into subdivisions or treat different reporting periods and metrics as equivalent. Maintain the live release while validating follow-up work locally.
