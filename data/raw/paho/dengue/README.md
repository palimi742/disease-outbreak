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

## Country table acquired (2026-12-15; accepted for noncommercial use 2026-12-16)

`country-table-ew44-2026.json` is a manually transcribed **official country-level
sample**, not synthetic data. Source: [PAHO EW 44 report, Table 1, page 1](https://www.paho.org/sites/default/files/2026/11/2026-cde-dengue-sitrep-americas-epi-week-44-nov.pdf).
The report displays an update time of November 25, 2026, 12:53 PM GMT−5.
The JSON records the original PDF URL and SHA-256. Download the URL with `curl -L
--fail`, verify the hash, render page 1, and compare both table columns by country.
The PDF is image-only; text extraction returned no text. Both pages were visually
reviewed and the table was reviewed at enlarged resolution.

The 18 country/territory rows sum to **1,891,071 cumulative cases** and **40,081
cases for the week**, exactly matching Table 1. The table is restricted to places
reporting in EW 44; its cumulative total is **not** the regional cumulative total
of 1,998,084. Do not add omitted countries as zeros. French Guiana and US Virgin
Islands have explicit weekly zeros; US Virgin Islands also has cumulative zero.
Keep territories distinct from metropolitan France and the United States.

The report calls these suspected cases and describes laboratory-confirmed cases
as a subset. It does not provide harmonized national case criteria, onset versus
notification date, population denominators, suppression conventions, or country
revision histories. Date basis remains `unspecified`, provisional is true, and
no incidence is calculated. The report notes that countries can revise counts.
Weekly values are transcribed directly, never differenced from cumulative totals.
Absent countries remain absent; structural blanks are not zero.

## Reporting-period resolution (2026-12-16)

The date gate is resolved for the **nominal PAHO reporting windows**:

| Measurement        | Source reporting labels | Inclusive dates       |
| ------------------ | ----------------------- | --------------------- |
| Cases for the week | EW 44, 2026             | 2026-11-01–2026-11-07 |
| Cumulative cases   | EW 1–44, 2026           | 2026-01-04–2026-11-07 |

These dates are **calendar-derived**, not dates printed in Table 1. The report's
page 1 distinguishes an EW 44 indicator from the cumulative EW 1–44 indicator.
[PAHO's published calendar rule](https://www3.paho.org/hq/dmdocuments/2016/2016-cha-epidemiological-calendar.pdf)
(page 1) defines Sunday–Saturday weeks, with week 1 ending on the first January
Saturday at least four days into the month. Applying that rule to 2026 starts
EW 1 on January 4 and EW 44 on November 1. January 1–3 belong to the previous
epidemiological year; they are not added to this EW 1–44 reporting window.
The `year_to_date` aggregation here means **epidemiological-year-to-date**.

Two primary-source cross-checks support this mapping:

- [Brazil's Ministry of Health / SINAN 2026 calendar](https://www.portalsinan.saude.gov.br/calendario-epidemiologico/)
  explicitly lists EW 1 as January 4–10 and EW 44 as November 1–7.
- [Colombia INS's EW 44 bulletin](https://www.ins.gov.co/buscador-eventos/BoletinEpidemiologico/2026_Boletin_epidemiologico_semana_44.pdf)
  (page 28, dengue section and footer) labels November 1–7 and reports 102,164
  cumulative cases, matching the PAHO Colombia row. Its weekly counts differ
  from PAHO's; this cross-check does not replace PAHO values or harmonize sources.

[ECDC's December 11 summary](https://www.ecdc.europa.eu/en/public-health-events/2017-eip-00005/2026-12-11)
labels this report as ending November 1. That date corresponds to **ISO** EW 44,
not the PAHO calendar. The documented source-priority decision is to retain PAHO's
calendar and reporting labels, supported by the national primary sources above;
we do not assert that ECDC has acknowledged or corrected the discrepancy.

The JSON's `periodResolution` retains the evidence URLs, locators, decision,
review date, and date origin. The source PDF hash and original numeric values
are unchanged. Adapter v2 propagates this evidence and a `calendar_derived_dates`
flag; it rejects dates inconsistent with the PAHO year/week labels, including
January 1 as the accumulation start or a publication date used as the cutoff.

These are nominal reporting bounds, **not** verified country-specific onset,
diagnosis, or notification dates. The source does not establish harmonized case
assignment dates, country completeness, or surveillance-season differences.
Date basis remains `unspecified`. Later country-specific evidence that changes
period semantics must create an explicit revision; never silently relabel data.

## Noncommercial reuse review and acceptance (2026-12-16)

The user confirmed personal/noncommercial use. The country table is accepted for
that scope under [PAHO's publication policy](https://www.paho.org/en/publications/permissions-and-licensing):
publications issued since December 6, 2019 use CC BY-NC-SA 3.0 IGO, permitting
noncommercial reuse with attribution and share-alike conditions. This 2026 report
is covered by the publisher policy; the review does not claim a license statement
was printed in the PDF. Table 1 credits PLISA and reporting ministries/institutes;
no separate external published table is identified. All contributors remain
credited, and no report artwork, third-party map, or PAHO logo is reproduced.

See [NOTICE.md](NOTICE.md) for the source citation, license links, modification
record, adaptation disclaimer, and scope. The report-derived adaptation is offered
under CC BY-NC-SA 4.0, one of the similar licenses PAHO explicitly permits for
adaptations. Original app code remains MIT. The earlier Tableau regional exports
have not been cleared by this report-specific review.

`country-table-ew44-2026.json` records `reuseReview`, source and adaptation licenses,
`accepted: true`, and an acceptance timestamp. `publishDengue` requires the scoped
reuse clearance, source license, adaptation license, citation, change record, and
disclaimer as well as the data/period checks. This is not clearance for commercial
use. A commercial use context requires separate PAHO permission before proceeding.

The globe now serves the report's weekly country counts for November 1–7, 2026.
Missing places remain missing, and state/province selections are explicitly
national fallbacks. Cumulative counts are separately adapted and validated, not
used as weekly map values. The **Learn more** panel displays source attribution,
license links, changes, and the adaptation disclaimer.

The official static PDF is reproducibly downloadable, but this remains a manual
table adapter, not an unattended country CSV export. No refresh is scheduled.
It is a dated snapshot, not current live dengue activity. Contract and rendered
presentation tests cover the accepted runtime and synthetic missing/revision
scenarios. Interactive browser verification remains pending because browser access
was unavailable during this review. A user-provided screenshot confirms Brazil
shows 18,756 weekly cases, the count legend, and November 1–7 tooltip dates;
it does not verify the full disease-switching sequence.
