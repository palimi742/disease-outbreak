# Disease visualization contract (Phase 6.1–6.5)

The published [disease catalog](disease-catalog.md) declares what data is available. A disease view is the frontend adapter that turns those published observations into presentation-ready information. It does not register new diseases, ingest surveillance data or change public snapshot permissions.

## Shared view

`src/lib/views/diseaseView.js` assembles the common view from an adapter's resolved map and detail resources. The view is a JavaScript object (not an additional database table or API response).

| Field                            | Meaning                                                                                                                                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                             | Stable disease ID matching the published catalog, not its display name or alias.                                                                                                                        |
| `metric`                         | Display metric with ID, definition, kind, unit and scale. The display scale does not make unlike source-specific case definitions comparable.                                                           |
| `ready`, `error`                 | Active map resource readiness and error. A detail failure must not hide an already loaded map.                                                                                                          |
| `getObservation(area)`           | Resolve the original observation for a geographic feature (or no observation). Retain the row's status, source, period and geographic coverage.                                                         |
| `globe.getAreaColor(area)`       | Color the resolved observation; missing values use the existing no-data color.                                                                                                                          |
| `globe.getAreaDescription(area)` | Accessible description with the measurement, source/period and national-versus-regional scope where relevant.                                                                                           |
| `selection`                      | Value (finite number or null), formatted value, explanation and status/freshness for the selected-area card. Zero is a valid reported value.                                                            |
| `legend`                         | Title, unit label, numeric scale, color function, maximum suffix, reporting note and unavailable label supplied to the generic MapKey.                                                                  |
| `details`                        | Pure adapter detail model with load state and retry, converted by the presentation layer into generic controls, content and supplementary report slots. Source details remain deferred until requested. |

Adapters provide the lookup and presentation rules. The common builder formats counts and percentages and handles loading, unavailable values and map/detail retry selection. The inactive globe uses neutral colors and location names, with no map data request.

The metric used for the dengue map is the existing reported-case display metric and scale; individual observations retain their original metric IDs and definitions. Influenza test positivity and Mexico's USMER classified-case share use separate metric identities, even though both are percentages.

## Adapter responsibilities

- `src/lib/views/influenzaView.js`: preserve national and regional lookup, valid positivity, explicitly labeled national fallback, Mexico's separate classification metric and detail hydration. Test positivity is the only influenza globe metric; the supplementary Mexican state report has its own week, patient-setting, load and retry state.
- `src/lib/views/dengueView.js`: preserve existing geographic lookup, count formatting, source-dependent reporting periods and freshness, Canadian provincial coverage gaps and detailed source profiles.
- `src/hooks/useDiseaseView.js`: invoke the two adapter hooks in a fixed React hook order, enable requests only for the selected published disease, and select the resulting view by ID. Keeping the influenza hook mounted preserves its Mexico report week and patient-setting selections when switching diseases. The existing session cache and deferred detail loading remain in use.
- `src/App.jsx`: manage selected disease, selected area and dialog visibility; pass the active view to the explorer. It no longer imports or branches on specific diseases. A published ID with no registered view stays in the unavailable-view state rather than displaying another disease's map.

## Migration boundary

Phases 6.1–6.3 establish the contract, extract disease-specific decisions and generalize the shared UI. `Globe` consumes only area color/description callbacks, `MapKey` consumes legend configuration, and `SelectionCard` displays a formatted value without assuming percentages. `LearnMoreDialog` owns dialog, loading and retry behavior; `detailPresentation.js` supplies disease-specific React controls and content. The influenza presentation supplies an additional report for Mexican states, separate from the primary details and globe metric. Phase 6.4 generalizes loading from published catalog paths, validates indexed periods and authorizes API reads from published resources. A new compatible disease requires a registered view adapter and validated published resources, but no separate resource-path routing or static-loader implementation. Phase 6.5 retains source-specific controls in the additional report and loads its index and weekly resources only when Learn more is open for a Mexican state. No catalog schema or database migration is required.

Tests in `scripts/disease-view.test.js` exercise the pure view contract against published snapshots, including zero versus missing values, regional and national fallback, Mexico weeks/settings, metric units, details and resource error/retry behavior. Existing presentation and loading tests guard the current UI and lazy-loading behavior.
