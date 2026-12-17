# CDC ArboNET dengue snapshot

Retrieved December 17, 2026 from the [official current-year dashboard](https://www.cdc.gov/dengue/data-research/facts-stats/current-data.html). The saved page links its visualization configuration, which in turn publishes the CSV URLs recorded in `provenance.json`. Raw CSV, HTML and configuration bytes are preserved and SHA-256 checked before preparation. The page update is December 16; the **data cutoff is December 15**, as supplied by `Data_Bites_Current.csv`.

## Accepted measurement

The tracker displays **1,814 confirmed/probable human cases for the 50 states and DC, year to date January 1–December 15, 2026**. Of these, 712 are locally acquired and 1,102 travel associated. These are provisional, residence-based reports, not infections acquired within each residence jurisdiction or a measure of current transmission.

The national value is an app-computed sum of mutually exclusive jurisdiction rows with `Travel status=All`, excluding Puerto Rico, US Virgin Islands, American Samoa, Guam and Northern Mariana Islands. The all-jurisdiction total is 3,278, including 1,464 territorial cases; do not put that combined total on the USA polygon because territories are represented separately. The original CSV retains all source rows and travel strata. Do not add `All` to its component travel strata. State-level observations now retain each explicitly supplied jurisdiction count. Texas has 49 cases (49 in the travel-associated stratum). A missing travel stratum is labeled “Not separately listed”; it is not invented as a reported zero. All 51 state/DC codes are checked against existing geometry IDs; 44 have explicit counts, seven have unavailable counts. An unlisted state does not receive the national total. Only explicit source zeros are displayed as zero.

The source summary reconciles each travel category and its reporting-jurisdiction count. Duplicate rows, unknown jurisdictions, malformed counts, travel-stratum disagreement, changed year or cutoff, and checksum mismatches reject preparation. We do not difference cumulative totals into weekly counts or repurpose the all-states-and-territories epidemic curve as a USA-only weekly series.

January 1 is a calendar-derived accumulation start. The cutoff is not a guarantee of reporting completeness or the last illness-onset date. Cases can be revised, and the source warns about underreporting and geographic comparisons.

## Reproduction and refresh

Run `npm run prepare:north-america-dengue` followed by `npm run test:dengue`. This validates local source artifacts and atomically replaces the combined CDC/PHAC serving snapshot only after both sources pass. It does not fetch data automatically.

For refresh, open the official dashboard, download its current configuration and the `Cases_by_Jurisdiction_Current.csv` and `Data_Bites_Current.csv` URLs in `provenance.json`. Preserve dated original bytes, update hashes/retrieval metadata and preparation input paths, verify the year and summary cutoff, and review the generated total and its strata. Preserve any prior accepted snapshot if validation fails. Do not infer the cutoff from the page-update date.

## Attribution and terms

Source: CDC ArboNET, with reports from state and territorial health departments. The original data is available free from the linked CDC dashboard. Source counts are retained; the app adds the explicitly described geographic aggregation, reporting bounds and visualization.

See [CDC use of agency materials](https://www.cdc.gov/other/agencymaterials.html). No separate third-party copyright restriction was found on these data exports. Most CDC information is public domain subject to attribution and the stated exceptions. Use and links do not imply endorsement by CDC, HHS or the US Government. No CDC logo is used. The project MIT license does not grant additional rights over source materials.

## Freshness check

The official current jurisdiction and summary CSVs were re-downloaded on December 17, 2026. Their SHA-256 hashes match the accepted artifacts byte for byte, and the cutoff remains December 15, 2026. `lastCheckedOn`, `lastCheckedAt` and the comparison result are retained in provenance separately from the original retrieval timestamp. Cards display the latest usable data in this saved CDC snapshot, its cutoff and check date. This statement is snapshot-specific, not a claim of live monitoring.
