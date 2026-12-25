# Project status

Updated: 2026-12-23 (local date).

## Current goal

Influenza and worldwide dengue use shared observation contracts, with PostgreSQL persistence and a production frontend connected to Neon through the Vercel read API. Dynamic disease catalog and search (Phase 5) and reusable disease visualization (Phase 6) are complete and deployed. The next goal is to expand disease and geographic coverage (Phase 7). Automated refresh remains pending. See the [database guide](../database/README.md) and [development roadmap](roadmap.md).

## Current Canadian coverage and year policy (2026-12-17)

The user selected **2026 data for the current view**, with older years reserved for a future timeline. This supersedes the historical Canadian count described in earlier checkpoints below.

- No usable official 2026 province-level dengue case-count dataset was verified. All 13 Canadian province/territory selections show unavailable, with the December 17 source-review date. No national value or invented zero is substituted.
- The 2025 PHAC/NML national study is excluded from current map selection. Canadian national WHO records remain missing in the 2026 snapshot. Alberta's verified 2024 case count (173) and PEI's verified 2025 zero are archived research only, not connected to the current map.
- The official Alberta catalog lists 2024 as its newest annual summary; the linked IHDA host was unreachable, so newer interactive data was not verified. BC's live dashboard dropdown did not list dengue. Reviewed Ontario guidance did not supply case counts; Québec positive-test and subprovincial figures were not accepted as 2026 province-wide cases. Reviewed NS, SK and NL exports/reports did not provide a usable 2026 dengue count. The research scope and remaining gaps are in [Canadian review](../data/raw/canada/dengue/README.md).
- Selection filters observation reporting year, not publication or retrieval year. Earlier observations remain in source artifacts for future historical work. The current map now has 162 reported country/territory values, 32 missing, and 44 separately counted US state/DC values. The 2026 rule does not harmonize weekly/monthly/year-to-date periods.
- Browser verification confirmed Ontario shows No data with the December 17 provincial review and no national substitution; Canada no longer shows the 2025 count. Learn more and the legend explicitly identify the 2026 policy. All 60 JavaScript tests, lint and production build pass; the existing bundle-size warning remains.
- A timeline is future work. No year slider, scheduled retrieval or claim of complete Canadian coverage is added.

## Completed

- Influenza globe and source-specific WHO, CDC, PHAC, and Mexico preparation.
- Executable shared contracts, four influenza adapters, and full-row parity and fallback checks. See [contract implementation](surveillance-contracts.md).
- Dengue adapter and manually transcribed official PAHO EW 44 country table. Its 18 country/territory rows reconcile to both printed totals; missing countries are not zeros.
- Metric-specific dengue count presentation and source details. Switching to dengue clears influenza percentages, controls, dates, and sources; the accepted PAHO snapshot supplies 18 country/territory values within the combined worldwide display.
- Reporting-period review: PAHO EW 44, 2026 is November 1–7; cumulative EW 1–44 is January 4–November 7. These are calendar-derived reporting windows, not harmonized event dates or a completeness guarantee. Primary calendar and national bulletin evidence, the conflicting secondary date, and the source-priority decision are recorded in [PAHO notes](../data/raw/paho/dengue/README.md#reporting-period-resolution-2026-12-16).
- Adapter v2 propagates period evidence and validates PAHO year/week dates, including epidemiological-year boundaries.
- Reuse review: PAHO's post-2019 publication policy supports the user's confirmed personal/noncommercial use. Source license, adaptation license, attribution, changes, and disclaimer are recorded in the [data notice](../data/raw/paho/dengue/NOTICE.md), the snapshot, shared output, and app source panel. Commercial use is not cleared.
- Accepted weekly dataset: 18 observations for November 1–7, 2026. Automated runtime checks verify enablement, national fallback, missing versus zero, and rendered license/source details.
- User-provided globe screenshot verifies Brazil's 18,756 weekly cases, the count legend, and the November 1–7 tooltip dates. This visual evidence covers that selected state of the app, not the full switching sequence.

## Global dengue expansion

- Added the official WHO Global dengue surveillance xMart export and a pure adapter. The raw artifact has 5,832 records for 194 places across all six WHO regions; the source hash and terms are retained in [WHO notes](../data/raw/who/dengue/README.md).
- One worldwide map combines WHO and PAHO reports without a user-facing weekly/monthly selector. It has 161 reported values (90 weekly, 71 monthly) and 33 missing results. Each country's actual period remains visible and Learn more shows its specific source, definition, attribution and terms.
- Selection uses the newest usable closed interval per country. PAHO wins equal endpoints; weekly resolution wins remaining equal endpoints. A newer missing stream can use a separately accepted usable stream with an explicit fallback reason. Counts, calendars, definitions and original source records remain intact; values are never summed, differenced or rescaled.
- The map legend says reporting periods vary. Counts covering different windows are not presented as synchronized disease-risk measurements. The raw source record remains authoritative.
- Added repeatable local preparation (`npm run prepare:who-dengue`), atomic serving output, checksum/period/count validation, and runtime/rendered tests. Retrieval is not scheduled.
- Dot separators were removed from the interface.

## US and Canadian dengue connection (2026-12-17)

- Added official CDC ArboNET CSV exports, linked dashboard configuration and PHAC CCDR HTML artifacts with pinned SHA-256 provenance and repeatable preparation (`npm run prepare:north-america-dengue`). Both sources validate before atomic serving output replacement.
- US: 1,814 provisional confirmed/probable cases among residents of 50 states and DC, January 1–December 15, 2026. Includes 712 locally acquired and 1,102 travel-associated cases. The app sums mutually exclusive jurisdiction rows, reconciles all travel strata with the official all-jurisdiction summary, and excludes 1,464 territorial cases. Source update December 16 is separate from the December 15 data cutoff.
- Canada: 48 travel-related laboratory cases among 325 persons tested at NML in 2025. This historical pilot study has partial testing coverage and is not a complete Canadian total or a local-transmission measure. The card and source panel identify these limits and the annual dates.
- Separate metrics, definitions, period aggregation and source terms are retained. No cumulative-to-weekly conversion is performed. State/province selections use labeled national reports; no subnational dengue observations were created.
- The combined map now has 163 reported values: 90 weekly, 71 monthly, one year-to-date and one historical annual report, with 31 missing among 194 locations. WHO/PAHO reports and their original values are unchanged. Earlier coverage counts below describe the preceding checkpoint.
- Browser verification completed for the USA card, CDC cutoff/travel breakdown/attribution, Canada historical annual card and NML/CC BY 4.0 details, Texas national fallback labeling, and return to influenza (Texas 30.29%). Source and rendered checks pass alongside the full JavaScript suite (56 tests), lint and production build.
- No current weekly national Canadian feed was verified. Improving comparable reporting-period coverage and obtaining provincial/state dengue observations remain future source work. Downloads are not scheduled.

## US state-level dengue extension (2026-12-17)

- CDC's official current jurisdiction and summary files were re-downloaded and their hashes matched the accepted snapshot. Latest provided cutoff remains December 15, 2026; check timestamps/results are retained separately from retrieval and publication dates.
- Added adapter v2 state/DC locations, series and observations with an explicit parent USA location. All 51 state/DC codes map to existing globe geometry; 44 have explicit counts and seven remain unavailable. Missing states do not receive the national total, and missing travel strata are labeled rather than invented as reported zeros.
- Texas now displays 49 provisional cases, January 1–December 15, 2026, with 49 travel-associated cases. Source details identify Texas as a state observation. Selecting the whole USA still displays the 1,814-case national aggregate. Country coverage remains 163; state reports are counted separately.
- Browser verification confirmed Texas at 49 cases with the latest-snapshot cutoff/check-date note and state-specific source details. Alaska shows No data and an explicit unlisted-state explanation. All 57 JavaScript tests, lint and production build passed; the existing large-bundle warning remains.
- Country and state colors, tooltips, cards and Learn more resolve the same selected observation. Other countries' province/state fallbacks are preserved. Cards identify the most recent usable data in the saved source snapshot, the source-check date and supplied data cutoff; this does not imply automatic refresh.

## Interface improvements

- The header identifies the selected disease with “Currently viewing:” and a 0.9-second text scramble. Reduced-motion preferences show the name immediately.
- Country and region fills transition over 600 milliseconds when their colors change; reduced-motion preferences disable the transition.
- Interface text has no dot separators. Run Prettier at the end of changes.

## Interactive verification completed 2026-12-17

Verified the local app at `http://localhost:5173/` through browser search, selection, and Learn more controls:

| Selection                             | Observed value | Reporting window                | Source/details                                                           |
| ------------------------------------- | -------------- | ------------------------------- | ------------------------------------------------------------------------ |
| India                                 | 33,864 cases   | October 1–31, 2026              | WHO monthly report; definition and WHO terms displayed                   |
| Viet Nam (Vietnam in location search) | 8,898 cases    | November 2–8, 2026              | WHO weekly report; ISO calendar and source details displayed             |
| Brazil                                | 18,756 cases   | November 1–7, 2026              | PAHO weekly report; source/adaptation licenses and attribution displayed |
| Antarctica                            | No data        | No observation                  | No fabricated zero or country-specific observation                       |
| Niger                                 | 0 cases        | October 25–31, 2026             | WHO weekly report; zero retained with dates and source                   |
| Niger after returning to influenza    | 24.24%         | Week starting November 16, 2026 | WHO FluNet Sentinel; 24 positive / 99 positive plus negative results     |

Returning to influenza restored the percentage legend, influenza explanation, metric selector, source dates, and WHO details. Dengue counts and source controls were replaced. The browser also confirmed the computed country-fill transition is `fill 0.6s ease-in-out`; a final screenshot showed the influenza globe. This targeted sequence does not establish full mobile, accessibility, or cross-browser coverage, and reduced-motion behavior was inspected in code rather than exercised through browser preference emulation.

Validation at the initial two-disease verification checkpoint: all 52 JavaScript tests and 3 Mexico Python tests passed, as did lint and production build. Prettier was run on the changed files. At that checkpoint the build warned about a large JavaScript bundle (approximately 11.46 MB minified, 986 KB gzip).

## Loading performance milestone (2026-12-17)

- `prepare:maps` generates compact disease map snapshots and separate detailed records from the prepared source data. The production build regenerates these snapshots automatically.
- Disease datasets are loaded on selection, source details when Learn more opens, and Mexico data by selected reporting week. Shared data resources cache successful loads within the session and expose loading, error, and retry states.
- The existing production build has approximately 663 KB of initial JavaScript (225 KB gzip), compared with the earlier 11.46 MB initial bundle. The production manifest test verifies that disease datasets are not statically imported into the entry and that initial JavaScript remains below 750 KB.
- The loading implementation is committed in `86ad84d`. The earlier interactive verification predates this refactor; a fresh full browser regression and deployment verification have not been performed in this documentation review.
- Repository review: 67 of 68 JavaScript tests passed, including the production loading-budget test against the existing build. All three Mexico Python tests and lint passed. The lone failure concerns the locally modified `data/raw/canada/dengue/alberta-licence.html` checksum; its original committed artifact matches the recorded hash.

## Hosted production milestone (2026-12-20)

- Neon development and production branches were populated using the validated import workflow. The development integration test passed, including schema isolation, snapshot parity, replay, rollback and revision history. The initial sync imported 31,877 observations and generated 107 snapshots.
- The production Vercel function uses a dedicated read-only PostgreSQL role. The frontend selects the hosted API through `VITE_MAP_API`; local static and database modes remain available. The flag accepts different capitalization and surrounding whitespace (`e5e33f4`).
- User-provided Chrome Network screenshots verified HTTP 200 responses for dengue, influenza, and influenza detail requests initiated by the deployed frontend. This verifies the production data path for those requests, not all endpoints or browser scenarios. Production Mexico weekly requests and dengue detail requests still need browser verification.
- A blocked script and repeated `loyalty` requests were also observed. No corresponding `loyalty` reference was found in the application source; an extension or injected script is suspected but not confirmed. Full browser regression and accessibility testing remain outstanding.

## Dynamic disease catalog contract (Phase 5.1, 2026-12-21)

- Defined a versioned public disease catalog response and executable structural validator in `src/lib/surveillance/diseaseCatalog.js`. It describes disease IDs, names, aliases, metric definitions, map/detail snapshot references and optional period collections such as Mexico's influenza history.
- Catalog membership means a disease is available for map selection. An empty catalog is valid; future disease IDs need not be hardcoded into the validator. Publication must verify actual snapshot availability and metric coverage separately.
- Contract tests exercise the existing snapshot layout, future IDs, missing/duplicate metadata, unsupported versions and unsafe resource references. Run `npm run test:catalog`.
- Verification: four catalog tests, ten API tests, three Mexico Python tests, formatting, lint and production build pass. The full JavaScript scripts suite passes 76 of 77 tests; the existing Alberta license artifact checksum mismatch remains unresolved. The existing bundle-size warning also remains.
- Phase 5.1 does not change search, publish a catalog, expose an endpoint, modify the database or deploy anything. The subsequent Phase 5.2 milestone implements generation. See [catalog contract](disease-catalog.md).

## Generated disease catalog (Phase 5.2, 2026-12-21)

- The common snapshot builder now generates `disease-catalog.json` automatically from registered map/detail resources and validated selected observations. Current output includes dengue (three metrics) and influenza (two metrics, including Mexico's weekly period collection). Registry entries without usable published observations do not qualify; reported zero does qualify.
- Catalog generation checks map/detail references, accepted observation identities and indexed weekly resources before returning a complete candidate. The generated JSON is saved alongside the static maps and included in the existing transactional database sync candidate (108 total resources). No database migration, live sync, endpoint exposure or frontend search changes were performed.
- Verification: nine catalog tests, ten API tests, three Mexico Python tests, lint, formatting and production build pass. The full JavaScript scripts suite passes 81 of 82 tests; the documented Alberta checksum mismatch and existing build chunk-size warning remain. Database integration was not rerun against Neon.
- Next: expose the stored catalog through the read-only local and hosted API (Phase 5.3).

## Catalog endpoint and dynamic search (Phases 5.3–5.4, 2026-12-21)

- Implemented read-only `GET /api/diseases` for local Vite database mode and Vercel using the fixed generated snapshot and shared parameterized read query. Requests with alternate paths, query parameters or write methods are rejected; missing or invalid snapshots and database failures return safe JSON errors. Static mode loads the same generated JSON.
- React uses the cached catalog instead of the hardcoded search list. Search recognizes disease names and aliases, selects by stable ID, handles loading/retry, empty and no-match states, and preserves current influenza/dengue visualization logic. The generic renderer remains Phase 6.
- Verification: 15 API tests, four search tests, nine catalog tests, three Mexico Python tests, lint, formatting and production build pass. Local Vite endpoint returned HTTP 200 and rejected invalid requests over loopback with a mocked database. The full JavaScript scripts suite passed 85 of 86 tests; the existing Alberta artifact checksum failure and build chunk-size warning remain.
- No live Neon sync, live database integration test, interactive browser regression or deployment was performed. Before deploying, sync the catalog-bearing snapshots to the intended database; an older database returns 404 for the catalog and the UI offers retry. Phase 5.5 remains open for live verification.

## Phase 5.5 verification (2026-12-21, complete)

- Local PostgreSQL integration test passed (isolated schema, migrations, replay, rollback and revision history). Local sync published 108 snapshots and inserted no duplicate observations. All 108 responses from the live local API matched the generated snapshots; invalid paths and writes were rejected.
- Static production preview and database-backed development browser checks passed for alias search, unpublished disease exclusion, keyboard selection and dengue/influenza switching. Texas showed 30.29% influenza positivity and 49 dengue cases. Dengue detail source records loaded; Mexico/Sonora weekly influenza details changed from 50.00% (week ending Dec 5) to 58.82% (week ending Nov 28), and returning to dengue correctly showed the labeled national report. A native search Escape interaction reopened the dropdown; prevented that default behavior and verified Escape closes it and clicking reopens it.
- Built with `VITE_MAP_API=true` and exercised the actual Vercel catalog/map handlers in a local preview against real PostgreSQL with read-only transactions. All 108 resources matched and browser disease switching and deferred detail loading passed. A simulated first-request 503 produced the retry state; retry recovered the valid catalog. This is hosted-mode code verification, not a deployed Vercel/Neon test.
- Added `npm run verify:api -- <base-url> <local|hosted>` to compare actual endpoint payloads against the complete generated snapshot set. Verified it against both local API modes and Neon-backed development. The full JavaScript scripts suite passed 85 of 86 tests; the known Alberta artifact checksum failure persists. Relevant API, catalog and search tests, Python tests, lint and build passed; the existing build-size warning remains.
- Confirmed the Neon development compute in the console and verified both local connection strings now target it. Execution environment DNS/network access to Neon was blocked. The owner ran the development integration test in Terminal; the connection closed during the large isolated import. The owner then ran the validated development sync successfully (`inserted: 0, snapshots: 108`). A read-only Neon SQL query confirmed all 108 development snapshot payloads match local PostgreSQL by aggregate digest and the catalog lists dengue and influenza.
- The owner retried the Neon development integration test successfully (1 passed, 0 failed), including all 31,877 observations, 108 snapshots, idempotent replay, rollback and revision history. The running Neon-backed development API independently passed the 108-resource parity check and three rejected requests; browser alias search, Texas influenza (30.29%) and dengue (49 cases), dengue details, unavailable disease exclusion and Escape dismissal passed.
- The owner synchronized the verified production branch (`inserted: 0, snapshots: 108`). A read-only production SQL query confirmed that all 108 snapshot payloads match the verified development and local snapshots by aggregate digest. The dedicated `tracker_api` role can select `map_snapshots` but cannot insert/update/delete/truncate them, read raw observation revisions or create objects in `public`, as reverified after sync. The owner deployed commit `ffeaddb` and ran the hosted API verification command successfully: all 108 catalog/map/detail resources matched and three invalid requests were rejected. The owner also confirmed the manual live-site checklist passed (alias search, unpublished disease exclusion, Texas influenza and dengue values, switching, details, Escape and refresh). Phase 5 is complete; the existing Alberta artifact checksum issue and build chunk-size warning remain.

## Phase 6.1–6.2 — Shared visualization contract and adapters (2026-12-21)

- Introduced a shared frontend view model for observation lookup, metric definition and formatting, globe colors and descriptions, selection and freshness, legend configuration, source details and resource load/retry state. The contract is a JavaScript interface, not a new database table. See [disease view contract](disease-view.md).
- Extracted influenza, Mexico influenza and dengue presentation decisions from `App.jsx` into dedicated adapters. The fixed-order React hook composition selects by catalog ID, gates map/detail requests, and preserves influenza control state while switching diseases. The main application now owns only common layout and selection.
- Existing explorer components and explicitly published data loaders are retained; generic component rendering and resource registration remain Phase 6.3–6.4. No new diseases, database/schema changes, published dataset changes or production deployment.
- Verification: five new adapter tests passed. The combined JavaScript scripts/backend suite passed 100 of 101 tests (the existing Alberta artifact checksum mismatch remains). Three Mexico Python tests, lint, formatting, build and the static entry/lazy-loading budget test passed; the existing bundle-size warning remains. Production-build browser preview passed Texas influenza (30.29%), dengue (49 cases) and deferred dengue details, Mexico Sonora default week (50.00%) and previous week (58.82%), switching to dengue (3,649 national cases) then returning to the same Mexico week with no browser errors. Live hosted/Neon regression remains Phase 6.6.

## Phase 6.3 — Generic visualization (2026-12-21)

- Removed influenza-specific fallback logic from `Globe`, percentage assumptions from `SelectionCard`, and disease branches from `MapKey` and `LearnMoreDialog`. The shared components consume adapter callbacks, formatted values, legend configuration and generic dialog slots.
- Moved the existing influenza/Mexico detail composition to its disease panel and composed both disease panels through `detailPresentation.js`. Existing data load/retry behavior and specialized controls are retained; no schema, dataset, API or production changes.
- Updated presentation test cases for the new component props and generic slots. At the owner's request no automated tests or builds were run for this milestone. The owner confirmed all nine manual browser regression checks passed, including both disease legends and details, missing data, Mexico metric and week selection, disease switching and globe interaction. Automated and live multi-mode verification remains Phase 6.6.

## Phase 6.4 — Generic data loading (2026-12-21)

- The selected published catalog entry supplies the map/detail resource paths to shared loading hooks. A reusable period-collection loader validates the index, resolves only listed dates and preserves Mexico weekly controls and deferred details. The Mexico metric is unavailable if its period collection is not published.
- Snapshot generation derives an exact publication set from the validated catalog and period indexes; unadvertised candidates are excluded from database sync and generated static imports. The generated `snapshot-loaders.js` replaces the earlier Mexico-only import list. Generated the 108 loader entries from the existing published JSON without changing any snapshot payload.
- Local and hosted map APIs authorize requests using the database's validated catalog and, when applicable, the exact indexed date. Malformed requests and writes are rejected up front; valid-looking unpublished paths are rejected without reading their target row. The dedicated catalog endpoint and read-only SQL permissions remain unchanged. This adds a catalog read per map request and an index read for dated snapshots; no performance measurement has been made.
- Updated regression test cases and the live parity script (now also rejects two unindexed date paths for each collection). At the owner's request, no tests, build, browser or live API verification were run. No schema migration, database synchronization or deployment was performed. The owner confirmed the local database-backed API parity command passed (108 published resources, five rejected requests). Manual static browser and build-budget verification are not independently confirmed.

## Phase 6.5 — Specialized features (2026-12-21)

- At the owner's request, removed the Mexico-only globe metric selector to avoid presenting two different influenza percentages as interchangeable. Influenza now always displays worldwide specimen test positivity with explicitly labeled national fallback.
- Mexico's DGE/SISVER classified-case share remains available in Learn more for Mexican states, with its existing onset weeks, patient settings, denominators, sampling limitations and source attribution. Changing the report controls cannot change the globe, legend or selection card. Report resources load only when requested and have independent loading/error/retry behavior.
- Retained the published catalog, all 108 snapshots and database/API contracts unchanged. Updated view and presentation regression test cases; no automated tests, builds or browser testing run at the owner's request. Manual verification is pending. No database synchronization or deployment was performed.

## Phase 6.6 — Testing and deployment (2026-12-21)

- During the manual regression checklist, the owner identified that location autocomplete favored dataset order over matching the beginning of a name (e.g. Ontario was below Montenegro and Montana for `ont`). Search now ranks exact names, name prefixes, later word prefixes and internal substrings in that order, with alphabetical tie-breaking before the eight-result limit. Added ranking regression cases, both of which passed in the owner's test run.
- The simplified world geometry does not include the US Virgin Islands, although its dengue observation exists. Use Norway (a reported zero in the saved snapshot) for the manual missing-versus-zero check instead. No geography or dataset changes were made.

- Owner ran lint, the production build (108 snapshots generated), the loading-budget test, the combined scripts/backend test suite (106 passed, one failed, none skipped) and all three Mexico Python tests. The sole failure was the existing historical Alberta artifact SHA-256 mismatch; the existing Vite chunk-size warning remains. Do not replace the expected checksum without verifying the source artifact. The initial JavaScript entry was 671.08 KB, below the 750 KB budget.
- Owner confirmed local PostgreSQL, Neon development, and live Vercel parity checks each verified all 108 resources and rejected five invalid requests. The tracked main branch was at location-search fix commit `8d36e8a`. The owner confirmed the live application works after deployment; individual browser checklist results were not independently captured. No new database migration or sync was needed because the published snapshot contents were unchanged.
- Phase 6 is complete. Verification results are based on the owner's terminal output and confirmations, not assistant-run tests.

## Phase 7.1–7.2 — Measles selection and acquisition review (2026-12-23)

- The owner selected measles as the third disease and approved the initial WHO country-level monthly scope, with US and Canadian regional coverage deferred. Phase 7.1 is complete.
- The official portal still lists the monthly classification workbook, companion reporting workbook and analytical update. The terminal attempt failed at DNS resolution, the research tool could not retrieve the binary files, and the browser download attempt was blocked by the client. The owner subsequently downloaded the primary workbook successfully; see the preliminary inspection below.
- WHO's general dataset terms permit public-health extraction and distribution subject to conditions, but restrict alterations outside minimal styling. Workbook-specific terms and permission for the proposed transformed/redistributed data remain unresolved. No new data is accepted or published. See [acquisition notes](../data/raw/who/measles/README.md) for owner download instructions and acceptance checks.
- Primary workbook inspection: 25,376 country-month rows from 2012–2026, 193 ISO3 codes (165 with country geometry), December 2026 release marker, 1,440 current-year rows with complete nonnegative measles classifications and matching totals. Newest months have substantially reduced coverage. Negative historical counts require clarification. The owner then acquired both companion files. Their 2025 and 2026 country-level total and classification counts reconcile exactly with the monthly workbook, and all regional/global monthly totals match the official update. The companion workbook is dated December 8, 2026; the slide methodology identifies onset month, temporary inclusion of pending cases as clinically compatible and inconsistent formal zero reporting. Recommend labeling the source total provisional reported measles cases, not definitively confirmed cases. The owner re-downloaded all three official files on December 23; each matched the retained original byte-for-byte and the assistant independently verified the matching SHA-256 hashes. Original HTTP headers were not captured. Qualified zero semantics, historical negative-count clarification, permission and owner acceptance remain pending. See the acquisition notes for artifact SHA-256 and diagnostics.
- Owner directed source preservation: retain original WHO counts, definitions and periods unchanged, use separate application metadata and no derived case totals. The WHO portal footer links to permissions and website copyright notices; public database/API redistribution under the general dataset terms remains unconfirmed. Proposed August 2026 coverage rule and qualified literal-zero display remain subject to acceptance.
- Owner agreed to continue private local development while deferring the public redistribution permission decision. Phase 7.2 local technical acquisition is complete; public reuse remains open. Source-derived data must stay ignored and outside public build/database sync.

## Phase 7.3 — Local Measles preparation (2026-12-23)

- Added Measles and its provisional reported-case metric to the internal registry, a pure adapter using the existing shared contracts, Python standard-library workbook reader, pinned provenance and `prepare:measles` command. The command validates original artifact hashes, raw cells, country keys, onset periods and classification parity without modifying original counts. Original historical negatives remain in source details, quarantined as invalid/null; absent or blank values never become zero.
- Local command completed: all 25,376 rows accepted into the private validation bundle, including 1,440 current-year and 23,936 historical records (149 missing, 14 invalid); 193 source locations, 165 mapped overall. Proposed shared August 2026 preview: 135 source country rows, 129 mapped (29 literal published zeros). This 80% threshold is an application proposal, not WHO completeness assurance. Full archive and chosen preview remain in ignored `data/raw/who/measles/downloads/prepared/who-measles-local.json`.
- Added synthetic unit cases for malformed source values, history quarantine, duplicates, dates, explicit zero and common-month selection. At the owner's request no automated test suites, lint/build or browser app verification were run. No source-derived data is tracked, no snapshot/public catalog registration, database sync or deployment performed. Wait for owner verification and public reuse review before publication. See [Measles source notes](../data/raw/who/measles/README.md).
- Owner subsequently confirmed all requested Phase 7.3 tests and lint passed and committed `0babc8a`. Phase 7.3 is complete for private local preparation.

## Phase 7.4 — Private Measles snapshot candidate (2026-12-23)

- Added `prepare:measles-maps` and an isolated candidate builder that consumes the validated local archive and existing `buildSnapshots()` output, verifies baseline static parity, selects only the proposed August 2026 onset month, and uses the existing catalog and published-resource validators. Map/detail rows preserve original count, status, source, period and geography; full source details remain deferred in the detail resource. No regional records or historical backfills are created.
- Preparation succeeded with 110 candidate resources, including the candidate Measles catalog entry and two new map/detail resources; all 107 non-catalog existing payloads remained identical by canonical JSON comparison. Measles contains 135 source rows, 129 mapped reports including 29 literal zero counts. The generated private resources and local-only manifest are in the ignored `data/raw/who/measles/downloads/candidates/<run-id>/` directory. Normal static snapshots, catalog, generated loaders and database/API publication are unchanged.
- Added synthetic candidate tests for baseline preservation, data parity, selected-period/zero/missing behavior, local-only provenance and mismatch rejection. Owner confirmed all four requested checks passed and committed `8783310`. No app/browser regression, database writes or deployment performed during Phase 7.4. Public reuse remains unresolved; do not commit or publish the candidate artifacts.

## Phase 7.5 — Private visualization integration (2026-12-23)

- Added a Measles adapter with the existing view contract, fixed count scale, shared color and formatting, lazy detail loading and retry. The Measles-specific details show source, onset period, provisional counts and national scope. Owner browser verification revealed that regional-only globe geometry hid available national US/Canada/Mexico colors. Added opt-in country overview geometry below the existing regional label threshold; clicking/searching for a nation displays the national value, and close zoom shows gray unsupported subdivisions. Existing influenza and dengue geography defaults are unchanged. No new geographic observations or historical substitutions.
- Added the explicit loopback-only `dev:measles` mode. Only the private candidate catalog, map and detail resources are served through the isolated development endpoint; existing diseases continue using ordinary static loaders. Normal modes do not advertise Measles; private build mode is prohibited, and direct access to ignored WHO downloads is blocked by Vite.
- Added synthetic view/transport tests and documented the local verification checklist. Owner confirmed all seven requested automated checks passed, including six Measles view tests, 16 API tests and lint. Screenshots verified Rubeola discovery, the national value and August period, source information and switching to Dengue; owner confirmed the corrected national globe behavior. Committed by owner as `6757dd3`. Phase 7.5 complete for private local use. Broader browser/network verification remains in 7.6. No publication, database sync or deployment performed.

## Phase 7.6 — Verification (2026-12-23, in progress)

- Added production artifact isolation coverage: normal generated loader/manifest must contain 108 published resources, all lazy, with exactly two catalog entries and no private Measles map/detail or acquisition assets. Existing 750 KB entry budget remains.
- Existing API authorization tests now explicitly reject private Measles paths; the live parity verifier adds those two to the previous five rejected requests when unpublished. No runtime API, database schema, snapshots or source values changed.
- Documented source attribution, methodology, and the staged [verification checklist](phase-7-verification.md). Owner runs the tests and browser checks. Step 1 verified from owner's terminal screenshots: lint and production build passed, 108 snapshots generated, both loading/build tests passed, entry JavaScript 678.87 KB (below 750 KB), all 120 of 121 JavaScript tests passed except the known historical Alberta checksum mismatch, no skips, and all three Mexico Python tests passed. Existing Vite chunk-size warning remains; no snapshot changes appeared in Git. Step 2: owner confirmed normal static preview and switching among all three diseases in private preview. Regeneration screenshot confirmed 110 candidate resources, 107 unchanged non-catalog payloads, 129 mapped reports, 29 explicit mapped zeros and August 2026. Private server started successfully. Detailed browser Network/request-blocking retry results were not independently supplied (synthetic retry tests passed). Owner confirmed local API parity (108 resources and seven rejected requests), after an initial connection refusal resolved by starting the server. Isolated local database test result not separately supplied; owner confirmed expected Neon development integration and 108-resource parity (seven rejected requests). Added a verification-only local hosted preview script using actual hosted API handlers with a forced local development database URL and read-only sessions; owner confirmed expected hosted API parity (108 resources and seven rejected requests). Hosted browser check, local isolated test confirmation and final lint/build restoration remain pending. Verify unchanged 108-resource local/Neon baseline; private 110-resource candidate remains local and cannot be synced. Full published Measles parity and release remain blocked on public reuse review and owner approval.

## Phase 7.7 — Production release review (2026-12-23, planning only)

- Found owner commit `79aa310` and a clean main branch at review. The normal baseline is still 108 resources; private Measles preparation and verification do not authorize a public third disease. Outstanding individual verification confirmations remain in the Phase 7.6 checklist.
- Re-reviewed official WHO dataset terms, permissions pages and the Immunization Data portal. The source workbook is still listed; no source-specific basis was identified that resolves our application JSON, static and public API redistribution question. No inquiry was sent. The live catalog was not accessible through the web research tool, so deployment compatibility and live parity remain unverified in this review.
- Added [release checklist and rollback plan](phase-7-release.md). Preserve the current private-only gate and source values. No changes to runtime, source files, generated snapshots, database, Git history or deployment. Wait for documented public reuse basis and explicit owner approval before any public integration.

## Next tasks

1. Add verified official datasets for further diseases and geographic gaps, one at a time (Phase 7).
2. Add repeatable source retrieval, validation, atomic publication, freshness/failure reporting, and retention of the last valid snapshot. Manual extracts require source-specific acquisition work before unattended refresh is possible.
3. Add historical trends, coverage indicators, compatible comparisons, and optional source-grounded AI features in that order.

See [roadmap](roadmap.md) for completion criteria and development workflow.

## Boundaries

The shared-model/worldwide-dengue milestone is committed as `227d115`, and the loading refactor is committed as `86ad84d`. Targeted production verification is recorded above. The source PDF's values and SHA-256 are unchanged by the period review. Regional export acquisition does not establish country coverage or an unattended API. The `.gitignore` rule excluding `docs/shared-data-model.md` is preserved; the draft remains local. Current executable model documentation is in `surveillance-contracts.md`.
