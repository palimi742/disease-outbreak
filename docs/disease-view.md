# Disease visualization contract (Phase 6.1–6.5)

The published [disease catalog](disease-catalog.md) declares what data is available. A disease view is the frontend adapter that turns those published observations into presentation-ready information. It does not register new diseases, ingest surveillance data or change public snapshot permissions.

## Shared view

`src/lib/views/diseaseView.js` assembles the common view from an adapter's resolved map and detail resources. The view is a JavaScript object (not an additional database table or API response).

| Field                            | Meaning                                                                                                                                                                                                   |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                             | Stable disease ID matching the published catalog, not its display name or alias.                                                                                                                          |
| `metric`                         | Display metric with ID, definition, kind, unit and scale. The display scale does not make unlike source-specific case definitions comparable.                                                             |
| `ready`, `error`                 | Active map resource readiness and error. A detail failure must not hide an already loaded map.                                                                                                            |
| `getObservation(area)`           | Resolve the original observation for a geographic feature (or no observation). Retain the row's status, source, period and geographic coverage.                                                           |
| `globe.getAreaColor(area)`       | Color the resolved observation; missing values use the existing no-data color.                                                                                                                            |
| `globe.getAreaDescription(area)` | Accessible description with the measurement, source/period and national-versus-regional scope where relevant.                                                                                             |
| `selection`                      | Value (finite number or null), formatted value, explanation and status/freshness for the selected-area card. Zero is a valid reported value.                                                              |
| `legend`                         | Title, unit label, numeric scale, color function, maximum suffix, reporting note and unavailable label supplied to the generic MapKey; optional secondary scale with separate metric and period labeling. |
| `details`                        | Pure adapter detail model with load state and retry, converted by the presentation layer into generic controls, content and supplementary report slots. Source details remain deferred until requested.   |

Adapters provide the lookup and presentation rules. The common builder formats counts and percentages and handles loading, unavailable values and map/detail retry selection. The inactive globe uses neutral colors and location names, with no map data request.

The metric used for the dengue map is the existing reported-case display metric and scale; individual observations retain their original metric IDs and definitions. Influenza test positivity and Mexico's USMER classified-case share use separate metric identities, even though both are percentages.

## Adapter responsibilities

- `src/lib/views/influenzaView.js`: preserve national and regional lookup, valid positivity, explicitly labeled national fallback, Mexico's separate classification metric and detail hydration. Test positivity is the only influenza globe metric; the supplementary Mexican state report has its own week, patient-setting, load and retry state.
- `src/lib/views/dengueView.js`: preserve existing geographic lookup, count formatting, source-dependent reporting periods and freshness, Canadian provincial coverage gaps and detailed source profiles.
- `src/hooks/useDiseaseView.js`: invoke the adapter hooks in a fixed React hook order, enable requests only for the selected published disease, and select the resulting view by ID. Keeping the influenza hook mounted preserves its Mexico report week and patient-setting selections when switching diseases. The existing session cache and deferred detail loading remain in use.
- `src/App.jsx`: manage selected disease, selected area and dialog visibility; pass the active view to the explorer. It no longer imports or branches on specific diseases. A published ID with no registered view stays in the unavailable-view state rather than displaying another disease's map.

## Migration boundary

Phases 6.1–6.3 establish the contract, extract disease-specific decisions and generalize the shared UI. `Globe` consumes area color/description callbacks and an optional geography mode, `MapKey` consumes legend configuration, and `SelectionCard` displays a formatted value without assuming percentages. `LearnMoreDialog` owns dialog, loading and retry behavior; `detailPresentation.js` supplies disease-specific React controls and content. The influenza presentation supplies an additional report for Mexican states, separate from the primary details and globe metric. Phase 6.4 generalizes loading from published catalog paths, validates indexed periods and authorizes API reads from published resources. A new compatible disease requires a registered view adapter and validated published resources, but no separate resource-path routing or static-loader implementation. Phase 6.5 retains source-specific controls in the additional report and loads its index and weekly resources only when Learn more is open for a Mexican state. No catalog schema or database migration is required.

Tests in `scripts/tests/application/disease-view.test.js` exercise the pure view contract against published snapshots, including zero versus missing values, regional and national fallback, Mexico weeks/settings, metric units, details and resource error/retry behavior. Existing presentation and loading tests guard the current UI and lazy-loading behavior.

## Phase 7.5 — Private Measles preview

The fixed-order view hook now supports Measles. `src/lib/views/measlesView.js` decodes the compact map and uses the shared view builder; `MeaslesDetails.jsx` presents the deferred national observation and source metadata. The metric is provisional WHO reported measles cases, not laboratory-confirmed cases alone. A fixed count scale of 0–1,000 reuses the registry scale and shared sequential palette. Dates describe the onset month, not the download month; the source cutoff/download date are separate. Literal zero is a source value with unknown reporting completeness. No record or missing count means No data. The adapter requests a country-level globe overview: whole US, Canada and Mexico geometries display their national observations at overview zoom. At the existing regional label threshold (scale 850), subdivision shapes replace them and stay gray. Clicking or searching for a country fits the national outline without automatically crossing that threshold; searching for a subdivision opens the regional level. Other diseases keep their existing rendering. No national value is copied into a subdivision.

Use the private mode only on your own computer. Stop other dev servers before starting:

```sh
# If a candidate hasn't been generated, run npm run prepare:measles-maps first.
MEASLES_CANDIDATE_ID="YOUR_RUN_ID" npm run dev:measles
```

Replace the placeholder with the run ID printed by your preparation command. Open the loopback URL Vite prints. The server only serves the three candidate resources through `/_local-measles/`; other resources use the ordinary static loader. This is not the database or production mode. Do not expose the server on the network or use the private mode for builds. Candidate files remain ignored.

Owner verification:

- Run `npm run test:measles-view` (six synthetic tests), `npm run test:shared`, `npm run test:measles-maps`, `npm run test:catalog`, `npm run test:search`, `npm run test:api`, and `npm run lint`.
- In the private preview, search Measles and rubeola; select it. Confirm the map legend identifies the August 2026 onset month and provisional count unit, not the December download date.
- Compare a positive national observation, a literal zero, and an absent report against the local candidate JSON. At overview zoom, confirm the US/Canada/Mexico are colored by their national counts and can be clicked directly. Zoom in to see gray states/provinces; select Texas/Ontario/Sonora to confirm No data. Zoom back out to restore national colors. Country search from close zoom returns to the national outline.
- Open DevTools Network; only the catalog is requested at initial discovery, the Measles map when selected, and Measles details when Learn more is opened. Check source link, definition, dates, and zero caveat. With request blocking/offline, force a detail request failure after a fresh page load; unblock then Retry loading data. The map should remain visible. Switch among Influenza, Dengue and Measles.
- At Phase 7.5 ordinary `npm run dev` listed only Influenza/Dengue. At Phase 7.7 the normal local release candidate lists all three diseases; the private transport remains opt-in and raw candidate paths remain blocked. Direct raw candidate paths must not expose files in either mode. Do not deploy or use a public URL for the private preview.

Phase 7.5 owner confirmed the requested automated checks and corrected national globe behavior and committed `6757dd3`. Broader testing and private preview network/retry verification are tracked in [Phase 7.6](phase-7-verification.md). Public database publication and production release are separate.

## Phase 7.8.4 — Private CDC regional visualization

The Measles adapter accepts the separate CDC `regionalObservations` and `regionalCoverage.USA` fields when present. It indexes only compatible state/DC map IDs, never NY partial or NYC values. At the existing subdivision zoom threshold (850), the Globe checks US land against the clipped viewport. When visible, its regional scope adds a separate blue CDC year-to-date legend (0–1,000+ cases) for compatible US jurisdictions. WHO monthly country reports retain their yellow-to-red scale (0–1,000+) at all zoom levels, with both periods labeled and not presented as comparable. Zoom out or rotate away from visible US subdivisions to remove the CDC legend. In this preview, Canada and Mexico retain national shapes unless the user explicitly selects one of their subdivisions, which reveals unavailable subdivision geometry. No national value is copied into a subdivision. The national-only release retains its existing geography behavior. A selected location's card and deferred details always use that location's own labeled metric, even if the viewport changes. NY has no full-state observation; its two unchanged source counts appear separately in Learn more. Other countries, states/provinces, Influenza and Dengue are not given substitute counts.

Start the explicit loopback-only CDC preview, after stopping other dev servers:

```sh
MEASLES_CANDIDATE_SOURCE=cdc MEASLES_CANDIDATE_ID="YOUR_CDC_RUN_ID" npm run dev:measles
```

Use the ID printed by `npm run prepare:cdc-measles-maps`. Only the existing three private resource paths can override static loading; raw downloads remain blocked. At Phase 7.8.4 the ordinary national release and production build did not contain CDC regional Measles data.

Owner verification: run `npm run test:measles-view` (ten tests), `npm run test:shared`, `npm run test:api`, `npm run lint`, `npm run build` and `node --test scripts/tests/snapshots/loading-build.test.js`. In the private preview, select Measles, search United States (700 WHO August cases), zoom in or search Texas (192 CDC confirmed resident cases through December 17), Wisconsin (2,614), Arkansas (0; colored, not gray), and New York (gray, two separate jurisdiction counts in Learn more). Confirm WHO national colors remain visible when zooming into Guatemala (1,342 August cases), Canada (4) and other nations, including when US subdivisions share the viewport. Search Ontario or Sonora to reveal gray unsupported subdivisions; selecting the country restores its national shape. Confirm the CDC blue scale appears only with visible US subdivisions and disappears when zooming out or rotating away; the WHO legend remains visible. Confirm source labels and reporting dates in cards, hover text and Learn more, and switch among all three diseases. At this checkpoint ordinary `npm run dev` showed only national Measles coverage. Owner subsequently confirmed the private preview tests.

## Phase 7.8.6 — Selected regional release

The normal local app now reads the validated regional extract alongside WHO national values; run `npm run dev` without a preview ID and repeat the above browser checklist. The CDC legend identifies the source, free availability and nonendorsement; Learn more retains the original source links and notices. Owner confirmed regional production database synchronization, hosted API parity and live regional verification.

### Measles color domains

The owner confirmed the Canadian regional preview and requested stronger color contrast. Based on the pinned snapshot distributions, the fixed display caps are WHO monthly 1,000+, CDC year-to-date 1,000+, and PHAC year-to-date 500+. These are linear display scales only, not case thresholds or harmonized risk measures. Larger values share the darkest color, but selection and details retain exact original counts. Missing reports remain gray, and the three source-specific legends stay separate.
