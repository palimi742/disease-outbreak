# License and third-party attribution

Original project code and documentation are licensed under the [MIT License](../LICENSE), copyright (c) 2026 Christian Palomo.

The project MIT license does not relicense third-party data, assets, or dependencies. These retain their respective copyright notices, licenses, terms of use, and attribution requirements, including when bundled with this project:

- Canadian CCDR dengue study data retains [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), attribution and limited-coverage notices; see the [PHAC source notes](../data/raw/phac/dengue/README.md). CDC dengue data retains attribution and non-endorsement notices under [CDC material-use terms](https://www.cdc.gov/other/agencymaterials.html); see the [CDC source notes](../data/raw/cdc/dengue/README.md).
- WHO global dengue records are displayed under the [WHO data terms and notice](../data/raw/who/dengue/NOTICE.md), with reporting-country attribution. They are not MIT-licensed.
- The WHO Measles national release retains WHO and reporting-country attribution, provisional status, unchanged source totals and original reporting dates. The owner accepts the extraction interpretation of WHO dataset terms section 1; no explicit WHO authorization is claimed. These data are not MIT-licensed. Original workbooks and historical records remain private. See [Measles release review](phase-7-release.md).
- CDC regional Measles selected release preparation retains [CDC agency-material terms](https://www.cdc.gov/other/agencymaterials.html), source attribution, free availability on the CDC website, and an explicit nonendorsement notice. No original dashboard configuration, artwork or historical groups are distributed. See [CDC Measles source notes](../data/raw/cdc/measles/README.md). Outbreak Tracker is independent and is not endorsed by CDC, ATSDR, HHS or the US government.
- PAHO dengue report-derived data uses CC BY-NC-SA 4.0, with the original PAHO publication under CC BY-NC-SA 3.0 IGO. This data is not MIT-licensed; see the [PAHO data notice](../data/raw/paho/dengue/NOTICE.md).
- PHAC regional Measles selected release preparation retains the [Canada.ca terms](https://www.canada.ca/en/transparency/terms.html), original regional total counts, attribution to the Public Health Agency of Canada, and source update and reporting periods. The prior noncommercial-use review is documented in [PHAC Measles source notes](../data/raw/phac/measles/README.md); no dataset-specific OGL declaration, separate written authorization or endorsement is claimed. Original dashboard scripts and weekly companion data are not released.

- Surveillance data from WHO, CDC, PHAC, and Mexico DGE/SISVER, including prepared snapshots and aggregates, remain subject to the applicable source terms. See [Data sources](data-sources.md#data-sources) and the source and provenance notes under `data/raw/`. The project MIT license grants no additional rights to these datasets.
- Map boundaries and other external geographic data retain their original source terms.
- The country-code lookup is derived from mledoze/countries under the ODbL; see its [attribution](../src/data/geography/country-codes-README.md) and [license](../src/data/geography/country-codes-LICENSE.txt).
- The browser-tab favicon uses [Lucide’s radar icon](https://lucide.dev/icons/radar), adapted with light/dark colors. It retains the [Lucide ISC license notice](../public/favicon-LICENSE.txt).
- The GitHub mark comes from [GitHub's Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg), licensed under [MIT](https://github.com/primer/octicons/blob/main/LICENSE). It identifies the repository link, retains its [GitHub MIT license notice](../public/github-mark-LICENSE.txt), and remains a GitHub trademark.
- Third-party software dependencies retain their own licenses and notices.

Preserve the applicable third-party notices and check the original source terms before redistributing data or assets.

## Supplemental country outlines

The [supplemental geography file](../src/data/geography/supplemental-countries.json) adds 73 outlines and the Jan Mayen polygon. [Natural Earth 1:50m map units](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_map_units.geojson) supplied the map units (Git blob `85c8767de8d1564bb171892762347a4b9fae30b6`). [Natural Earth countries](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson) supplied Antigua and Barbuda (blob `9d99f26dc470fcdbd08b062c813005acbdf73ccb`). The application separates French Guiana and Svalbard using existing atlas polygons.

Gibraltar, Bouvet Island and the US Minor Outlying Islands use [mledoze/countries outlines](https://github.com/mledoze/countries/tree/master/data), derived from Thematic Mapping World Borders. See the [database license](../src/data/geography/country-codes-LICENSE.txt) and [upstream attribution](https://github.com/mledoze/countries#geojson-and-topojson-outlines). Source files were retrieved December 29, 2026. The extract keeps geometry, assigns numeric IDs and supplies display names. Review source terms before distribution.

## Worldwide regional outlines and selected surveillance release

The worldwide administrative boundaries are derived from [Natural Earth Admin 1](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) version 5.1.1, downloaded December 30, 2026. Natural Earth data are public domain. The extract simplifies outlines, assigns stable regional identifiers, and combines UK districts into four nation outlines. Boundaries are for visualization and do not establish political or jurisdictional claims.

The selected national and regional surveillance release retains its original source links, reporting dates, attribution and terms. See [Phase 9 release review](phase-9-source-review.md#selected-production-release-preparation-december-30). The owner's extraction decision does not establish a new data license.
