# PAHO dengue export sample

Retrieved on 2026-12-15 from the official [PAHO dengue portal](https://www.paho.org/en/arbo-portal/dengue-data-and-analysis).
The portal embeds [dashboard ID 1001](https://ais.paho.org/arboportal/DENG/1001en_DENG_AME_Cases.asp), Tableau workbook `1001en`, view `Numeralia`.
Attribution displayed: Integrated Arbovirus Platform (PIA), with data reported by ministries and institutes of health in the Americas.

## Original files

- `americas-suspected-cases-2026-retrieved-2026-12-15.csv`: sheet `W Cases`, year filter 2026. One headerless value, formatted as 2,200,520. Region of the Americas aggregate suspected cases; not confirmed cases or a weekly increment.
- `americas-annual-trend-retrieved-2026-12-15.csv`: sheet `W Trend`. Columns `Year`, `Countries_Rep`, `Total`; 26 records covering 2014–2026. Each year has one total row and one reporting-country-count row, with structural blanks in the other measure. The 2026 total agrees with `W Cases`; its reporting-country count is 40.
- `provenance.json`: export settings, source links, byte sizes, and SHA-256 checksums.

Both exports are preserved byte for byte, including UTF-16 little-endian encoding, BOM, and CRLF line endings. Despite the CSV download label, the trend file uses TAB delimiters. Do not parse its thousands separators as column separators. Structural blanks must remain distinct from measured zero.

## Reproduce the download

1. Open the official portal and its embedded dashboard; allow Tableau to load.
2. Keep the year filter at 2026 for `W Cases`.
3. Select toolbar **Download > Crosstab**.
4. Choose `W Cases` or `W Trend`, select **CSV**, and download.
5. Preserve the original export, record the retrieval date/settings, and calculate its checksum. Reconcile the matching current-year totals.

The interactive export was successfully tested for both sheets. A direct request to the unauthenticated Tableau `.csv` URL returned HTTP 403; a stable unattended download/API is not verified. Do not hardcode short-lived trusted-session URLs.

## Meaning and limitations

These are preliminary, revisable regional aggregates. The dashboard says update epidemiological weeks vary by country. The exports do not supply individual countries, exact period start/end dates, case-definition methodology, incidence denominators, or revision history. The current-year figure is incomplete-year reporting, not a full-year total or a single-week count. Do not infer an exact week cutoff from the retrieval date.

This is an official source/export sample for contract discovery, **not a map-ready country dataset**. Never distribute the regional total across country or state polygons. Country-level sample acquisition remains open: the [Brazil profile](https://www.paho.org/en/arbo-portal/countries/brazil-country-profile) linked its own dashboard, but that dashboard remained loading during this check.

Source terms: [PAHO site terms](https://www.paho.org/en/terms-and-conditions-use-site). No dataset-specific redistribution license was established in this audit; retain PAHO attribution and resolve redistribution terms before publishing these files as a public dataset. The repository MIT license does not relicense PAHO data.

Before ingestion: obtain country identifiers and reporting cutoffs, document exact case definitions and missing-value conventions, verify cumulative versus interval fields and revision behavior, and confirm reuse terms. The sample is not wired into the application.
