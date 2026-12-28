# CDC regional measles acquisition review

Reviewed and acquired December 24, 2026. This is Phase 7.8 source evaluation, not publication approval.

## Official source

- [CDC Measles Cases and Outbreaks](https://www.cdc.gov/measles/data-research/index.html), section "Map of measles cases among U.S. residents."
- [Map configuration with embedded source rows](https://www.cdc.gov/measles/test/state-with-active.json), linked directly by that page.
- [CDC use of agency materials](https://www.cdc.gov/other/agencymaterials.html).

Both files were downloaded twice on December 24 and matched byte-for-byte. Original files are retained unchanged in the ignored `downloads/2026-12-24/` directory. No response headers were collected.

| File                     | SHA-256                                                            |
| ------------------------ | ------------------------------------------------------------------ |
| `page.html`              | `810099e1cf262dd6af6a5fbd9579791a9e19a13955abf49c8376ab767520c394` |
| `state-with-active.json` | `1006324fe83cc7f58cd26685c5420d8a9076f7e7517083b294d3f49b3767653d` |

The official map reports data as of December 17, 2026. Its JSON contains 208 rows, partitioned by the `year` field into four 52-row groups: 2024, 2025, 2026 and Cases in the last 4 weeks. The groups repeat geographic metadata and several count columns. Select just the intended group, never sum repeated columns or groups.

## Proposed initial regional metric

Use the 2026 group (`year === "2026"`) and preserve its original `cases_calendar_year` values; all match the accompanying `cases_2026` column. These are preliminary confirmed cases in US residents notified to CDC, not probable cases or international visitors. CDC assigns case years using rash-onset epidemiological weeks. The source cutoff is December 17, not a complete calendar year or a monthly period. CDC's normal notification cutoff is Thursday noon Eastern; holiday schedules may differ. Do not imply that state reporting is complete or real time.

Acquisition diagnostics:

- 52 unique jurisdictions: 50 states, District of Columbia and separately reported New York City.
- Every 2026 selected count is a nonnegative integer string; there are five literal zeros and no blank values. The 47 positive records sum to 9,191, consistent with the resident figure on CDC's page. The all-US total of 9,210 includes 19 international visitors and is not the same metric.
- The existing North America geometry has 51 US subdivision names, all found in the source. New York City has no separate map geometry. The New York State record excludes separately reported NYC; retain both original records and leave the full-state polygon uncolored unless a separately approved valid full-state observation is acquired. Both jurisdiction figures can be presented with explicit scopes in details. Do not silently add them together or represent the state-only value as full-state coverage.
- Examples for validation: Texas (192), Wisconsin (2,614), Pennsylvania (1,967), Arkansas (0); all use the same source cutoff and resident definition.
- The last-four-weeks group is a separate recent-report measure, not an onset-month equivalent. The official rendered map describes its dates as November 22–December 17, 2026. The 52 rows match the `4weeks` column and include 31 explicit zeros. Keep this group and the 2024–2025 groups in the original archive; defer serving them in the initial YTD proposal.

## Reuse review

CDC's general agency-material policy permits reuse of most federal public-domain material with attribution, a prominent nonendorsement notice, unchanged substantive content and a statement that the original material is freely available on the agency website. It excludes certain third-party, contractor, grantee and state/local materials. The selected counts are CDC's published aggregate surveillance figures; no separate restriction was identified on the reviewed map, but the policy is not a blanket license for every linked resource. Proposed reuse is limited to faithful numeric values and necessary metadata, with attribution and the required notices; no CDC logos, graphics, linked third-party materials or original dashboard configuration would be published.

## Integration proposal (owner approved preparation)

Keep the WHO August 2026 national map and the CDC 2026 year-to-date regional reports visibly separate by metric, scope and reporting period. Provide an explicitly labeled US regional view with its own legend, or a regional zoom transition that adds a distinctly colored CDC legend for compatible state observations while retaining WHO national colors on their separate scale. Do not present WHO monthly country counts and CDC year-to-date state counts as comparable on one scale. Preserve the WHO national US record. Keep unsupported subdivisions gray and never treat missing data as zero. Do not modify Influenza or Dengue.

The owner approved continuing with the proposed distinct CDC year-to-date metric. The initial regional adapter uses January 4, 2026 (start of the epidemiological year described by the source FAQ) through the December 17 notification cutoff; it does not establish complete onset coverage. The proposed map display scale of 0–3,000 cases is application presentation metadata, not a change to observations.

Run `npm run prepare:cdc-measles` to validate pinned artifacts, selected records, crosswalk, source count parity and reviewed totals; the command writes only the ignored `downloads/prepared/cdc-measles-local.json` candidate. Expect 52 jurisdictions, 47 positive reports, five zeros, resident reconciliation total 9,191, 50 mapped reports, five mapped zeros and two unmapped reports. Missing/malformed or incomplete selected exports fail validation rather than being coerced or published. Run `npm run test:cdc-measles`, `npm run test:shared` and `npm run lint` before the next snapshot step. The tests are synthetic and do not require the ignored acquisition files.

Next: verify preparation, then build and verify one US regional candidate through the existing snapshot/catalog/visualization workflow. Evaluate PHAC separately after the CDC integration. No application, database, production snapshot or deployment changes were made during acquisition.

## Isolated regional map candidate (Phase 7.8.3)

Run `npm run prepare:cdc-measles-maps`. It revalidates and re-prepares the pinned export, checks the normal generated 110-resource release against local static snapshots, then stages a private candidate in `downloads/candidates/<run-id>/`. Expect 110 baseline and candidate resources, 107 unchanged complete payloads, 135 unchanged WHO national rows, 52 CDC regional rows (50 mapped, five mapped zeros and two unmapped), and two Measles metric IDs. Regional rows keep original counts, source profiles, periods and detail IDs; separate `regionalCoverage.USA` metadata describes the CDC series. No national observation is derived. The source total remains a reconciliation diagnostic, never a map observation. The original public catalog, loaders, snapshots and database sync remain unchanged.

Owner verification: `npm run test:cdc-measles-maps` (five synthetic candidate tests), `npm run test:catalog`, `npm run test:measles-view`, `npm run lint`, `npm run build` and `node --test scripts/tests/snapshots/loading-build.test.js` (two tests, only 110 normal published resources). The normal application remains unchanged for this checkpoint. Do not use the CDC candidate as a database sync input; the regional visualization and explicit local preview transport follow next.

## Selected release preparation (Phase 7.8.6)

The owner approved local preparation following private preview verification. The source review applies to the selected 52 aggregate jurisdiction counts and required metadata only; no separate written authorization or government endorsement is claimed. The raw archive and private preview remain ignored. The source figures are unchanged.

`npm run prepare:cdc-measles-release` verifies both original artifact hashes, revalidates the private candidate and checks the pinned canonical selected release before writing `src/data/surveillance/cdc-measles.json`. `npm run prepare:maps` composes the separate regional records with the national release. Expect 110 resource paths, 107 unchanged complete non-Measles/catalog payloads, 135 unchanged national records, 52 regional records (50 mapped, five mapped zeros, two unmapped). No database sync is performed. The normal local app now shows regional coverage without private mode.

Run `npm run test:cdc-measles-release`, `npm run test:cdc-measles-maps`, `npm run test:measles-view`, `npm run test:catalog`, `npm run test:shared`, `npm run test:api`, `npm run lint`, `npm run build`, `node --test scripts/tests/snapshots/loading-build.test.js` and the local `npm run test:db`. Verify the two separate legends, source and nonendorsement notices, original national and state counts, zero versus missing, New York jurisdiction details and other diseases. After owner verification, separately approve synchronization of local/Neon development and production. On a database already containing the national release, expect 52 new observations and 110 snapshots; replay inserts zero. Owner confirmed production synchronization returned 52 inserted observations and 110 snapshots; the owner also confirmed the matching Vercel deployment verification (110 hosted resources and five rejected requests) and live Texas observation in release commit `d788b2c`.
