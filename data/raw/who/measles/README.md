# WHO provisional monthly measles data — Phase 7.2

Review date: 2026-12-23 (America/Chicago). **Candidate only; not accepted or published.**

## Official source and access

[WHO Immunization Data Portal](https://immunizationdata.who.int/global?topic=Provisional-measles-and-rubella-data) lists the country/month/year/final-classification workbook for monthly or weekly reporting Member States since 2012. The same page links the supporting reported cases and incidence workbook and a monthly analytical presentation.

- [Classification workbook](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/404-table-web-epi-curve-data.xlsx) — primary candidate.
- [Cases and incidence workbook](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/403-table-web-reporting-data.xlsx) — supporting definitions, coverage and reconciliation candidate.
- [Global monthly update](https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella/global-mr-update.pptx) — supporting release and reporting context.
- [WHO monthly surveillance methodology](https://www.who.int/teams/immunization-vaccines-and-biologicals/Immunization-data-and-decision-making/surveillance/monitoring/provisional-monthly-measles-and-rubella-data) and [surveillance standards](https://www.who.int/emergencies/outbreak-toolkit/disease-outbreak-toolboxes/measles-outbreak-toolbox).

The portal links were verified on the review date. Shell curl failed with code 6 (host resolution); the web research tool could not open the three binary downloads. A browser attempt at the primary workbook returned ERR_BLOCKED_BY_CLIENT, with no observed download. This does not establish that WHO's files are unavailable to the owner. No actual workbook or presentation has been acquired in this session.

## Local acquisition

Run in the repository root in the owner's Terminal. Keep original bytes in
the ignored downloads directory, separate from prepared surveillance data.
Use a new dated directory if retrieving on another day; do not overwrite a previously retained release.

```sh
(
  set -e
  dir="data/raw/who/measles/downloads/$(date +%F)"
  mkdir -p "$dir"
  base="https://immunizationdata.who.int/docs/librariesprovider21/measles-and-rubella"
  for name in 404-table-web-epi-curve-data.xlsx 403-table-web-reporting-data.xlsx global-mr-update.pptx; do
    if [ -e "$dir/$name" ]; then
      echo "Existing artifact: $dir/$name — refusing to overwrite" >&2
      exit 1
    fi
    curl -fL --retry 2 --max-time 120 --show-error \
      --dump-header "$dir/$name.headers" \
      -o "$dir/$name.part" "$base/$name"
    unzip -tq "$dir/$name.part"
    mv "$dir/$name.part" "$dir/$name"
    file "$dir/$name"
    shasum -a 256 "$dir/$name"
  done
)
```

Expect valid Office Open XML ZIP containers, no ZIP integrity errors and a SHA-256 digest for each original file. Integrity alone does not validate the expected workbook sheets or contents. If Terminal cannot download, use the official portal manually and save the original, unedited files in the same dated directory. Report the actual retrieval date and any failures. Do not commit the downloads or their derivatives until reuse clearance is established. A repeat download into a separate directory should be compared by SHA-256 and release metadata; a different hash may represent a new release, not necessarily an error.

## Definitions and limitations

The monthly methodology documents underascertainment and a reporting lag of roughly one to two months. The newest month is not automatically suitable for display. The surveillance standards distinguish laboratory-confirmed, epidemiologically linked, clinically compatible and discarded classifications. These are general standards, not yet verified workbook column semantics. The separate [annual JRF definition](https://immunizationdata.who.int/global/wiise-detail-page/measles-reported-cases-and-incidence?DISEASE=MEASLES) excludes clinical-only cases from totals in elimination settings; do not assume that the monthly export applies the same rule.

Prefer an explicitly source-reported confirmed measles total, if one exists and reconciles with the official methodology. Otherwise determine whether the classification fields are mutually exclusive and whether a derived sum is authorized. Never add rubella, suspected, discarded or overlapping total rows. Month date basis (onset, report, notification or unspecified) and actual release cutoff remain unknown. A blank, absent row, suppressed cell, or default-filled spreadsheet zero is not evidence of a reported zero.

## Reuse review — not cleared

[WHO general dataset terms](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) were reviewed on 2026-12-23. Sections 1 and 3 permit public-health extraction, inclusion and distribution subject to attribution to WHO and underlying reporting countries. Section 4 limits alteration without prior written permission to minimal publication styling; section 9 requires clearance for third-party components. Commercial promotion and implied WHO endorsement are prohibited; do not reproduce the WHO emblem.

No workbook-specific license, source notice, third-party credit or written adaptation authorization has been verified. Do not assume the CC BY 4.0 default for another WHO portal or the repository MIT license applies. Before publication, confirm applicability of the terms and obtain written clarification/permission where necessary for classification aggregation, geographic crosswalks, metadata additions, record selection, conversion to JSON and redistribution via Git, static bundles, database/API and public visualization. The [portal data contact guidance](https://immunizationdata.who.int/docs/librariesprovider21/additional-datasets/how-to-access-more-data.pdf) identifies vpdata@who.int as a data inquiry contact; no inquiry has been sent.

## Acceptance gate (pending)

- Record actual file size, original SHA-256, URL, retrieval timestamp, source release and report cutoff, sheet and header layout, metadata/notes, and second-download result.
- Inspect exact classifications, official confirmed totals, date basis and revision/provisional fields; compare representative countries and totals against the companion WHO release.
- Enumerate country codes, regional/global aggregate rows, duplicates, unknown codes, coverage by 2026 month, mapped and unmapped countries, positive counts, explicit zeros, missing/blank/suppressed/invalid values. Compare codes against `src/data/geography/country-codes.json` and actual globe geometry. Do not conflate all-time reporting coverage with current-month map availability.
- Keep pre-2026 observations as history; recommend a common closed 2026 month with an adequate coverage threshold to be decided after inspecting the data. Do not backfill missing countries from earlier months. Recommend strict no-data for unsupported state/province selections until an approved regional source exists.
- Confirm redistribution/adaptation clearance and attribution for the particular workbook; agree on metric, period selection and geographic fallback with the owner.

Phase 7.3 is blocked until these checks pass and the owner agrees to the source's suitability. No disease catalog entry, surveillance adapter, prepared observations or map resources exist for measles yet.
