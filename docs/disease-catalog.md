# Public disease catalog (Phases 5.1–5.4)

The existing surveillance registry (`src/lib/surveillance/catalog.js`) defines disease and metric identities for ingestion and storage. The public discovery catalog describes the subset actually available to explore on the globe. Knowing a disease's name or storing a historical observation does not establish map availability.

## Version 1 response

The executable validator is `validateDiseaseCatalog` in `src/lib/surveillance/diseaseCatalog.js`. The same JSON response is used by the `GET /api/diseases` endpoint and offline static development. The following is an abbreviated example of a valid catalog containing only influenza; it illustrates the contract, not the generated production response.

```json
{
  "schemaVersion": 1,
  "diseases": [
    {
      "id": "influenza",
      "name": "Influenza",
      "aliases": ["flu"],
      "metrics": [
        {
          "id": "influenza_test_positivity",
          "name": "Influenza test positivity",
          "kind": "proportion",
          "unit": "percent",
          "definition": "Positive influenza surveillance specimens divided by tested specimens; surveillance populations differ by source."
        },
        {
          "id": "influenza_confirmed_share_classified_usmer",
          "name": "Influenza-confirmed share of classified USMER cases",
          "kind": "proportion",
          "unit": "percent",
          "definition": "Classification 3 divided by classifications 3 plus 7, USMER only."
        }
      ],
      "resources": {
        "map": "influenza.json",
        "details": "influenza-details.json",
        "periodCollections": [
          {
            "id": "mexico",
            "index": "mexico-catalog.json",
            "mapDirectory": "mexico",
            "detailDirectory": "mexico-details"
          }
        ]
      }
    }
  ]
}
```

## Field semantics

| Field                                | Meaning                                                                                                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`                      | Version of the discovery response, independent of individual snapshot versions.                                                                                   |
| `diseases`                           | Published selectable diseases only. An empty array means none are available; it is not a network failure.                                                         |
| `id`                                 | Stable disease ID from the surveillance registry; never use a display name as the selection key.                                                                  |
| `name`, `aliases`                    | Display name and alternative search terms. Aliases may be empty; duplicate case-insensitive names within one disease are rejected.                                |
| `metrics`                            | Nonempty list of supported metric IDs, names, kinds, units and definitions from the shared registry. Metric availability can vary by location and period.         |
| `resources.map`, `resources.details` | Relative logical snapshot paths, not arbitrary URLs or filesystem locations. Both are required in v1, matching the current serving model.                         |
| `resources.periodCollections`        | Optional additional period-based data represented by an array (empty when unused). Each collection has an ID, index path and directories for the map and details. |

For period collections the index supplies valid period-end dates; the current Mexico format uses `<directory>/<periodEnd>.json`. The client must not accept arbitrary period values as resource authorization. Phase 6.4 resolves paths using the catalog and validated period indexes. Server-side authorization independently confirms publication; read-only database permissions remain required.

## Publication rules

- Generate metadata from the existing registry and the same validated snapshot set used for serving. Do not maintain a separate production list of names.
- Include only diseases with usable published observations and matching map/detail resources. Reported zero is usable; missing or suppressed data is not. The catalog does not promise coverage at every location.
- Include the metrics actually supported by the published resources, including additional regional or period collections. Do not advertise metrics only because they exist in ingestion history or the registry. For example, historical Canadian dengue laboratory counts and unserved incidence are not current dengue map metrics.
- Verify the existence and consistency of referenced snapshots and index entries before generating or publishing the response. Lexically safe paths are not proof a resource is public.
- Keep internal source paths, credentials, connection details and raw observations out of public discovery metadata. Publish catalog and snapshots consistently across static, local database and hosted modes.

## Catalog generation and publication (Phase 5.2)

`buildSnapshots()` registers each disease's map/detail resources as it emits them. `scripts/build-disease-catalog.js` resolves their selected records against the accepted observation bundles, checks the map/detail references and values, verifies indexed period resources, and derives membership and metric IDs from reported observations. Missing, invalid and suppressed records cannot qualify a disease or metric. A reported zero can qualify. Invalid references fail generation instead of silently advertising unavailable data. Names, aliases and metric metadata come from the existing surveillance registry.

`npm run prepare:maps` writes the resulting `src/data/maps/disease-catalog.json` along with the other snapshots. The production build runs the same preparation automatically. The database sync consumes the same `buildSnapshots()` result and stores the catalog under the `disease-catalog.json` key in `map_snapshots`, in the existing transaction with the map and detail snapshots. No new database migration is required. Static output is staged before replacement, with the generated catalog written last; the filesystem replacements are not a single atomic transaction.

The current generated catalog contains influenza and dengue, with two and three published metrics respectively. Mexico's weekly resources are represented as an influenza period collection. The historical Canadian NML dengue metric and incidence are excluded. The catalog uses its own endpoint; Phase 6.4 replaces the original disease-specific map allowlist with catalog/index-based authorization. Deployment and database sync remain explicit operations. Visualization configuration and generic map decoding belong to Phase 6.

## API and search (Phases 5.3–5.4)

`GET /api/diseases` reads the fixed catalog snapshot through the existing parameterized, read-only `map_snapshots` query. It rejects write methods (405) and unexpected paths or query parameters (400). A missing catalog returns 404; a database error or invalid stored catalog returns a sanitized 503. Responses use `Cache-Control: no-store`. The map endpoint continues to reject catalog and arbitrary resource paths. The same endpoint is available through local Vite database mode and the hosted Vercel function. Static mode loads the generated JSON without a network API request.

React loads the catalog once per session using the same data-source configuration and resource cache as the map snapshots. Search uses display names and aliases, case-insensitively; the selected state uses stable disease IDs. Focusing the search input lists available diseases, typing filters them, Enter selects the first match, and Escape closes the list. Loading, unavailable catalog, retry, empty catalog and no matching diseases are distinct states. API failure never silently falls back to a bundled catalog. The globe's current two disease-specific rendering paths remain intact; a future disease's renderer is Phase 6.

Before deploying this version in database mode, synchronize the catalog-bearing snapshot set to the intended database first (development before production). An older database without `disease-catalog.json` returns 404 and search will show retry rather than the old hardcoded names. See the [database guide](../database/README.md). Static local development needs no sync. No live sync or deployment has been performed for these milestones.

## Verification

Run `npm run test:catalog`. The tests verify the contract, generated catalog parity with static snapshots, actual published metrics, reported-zero versus unavailable values, missing map/detail/index resources, mismatched observations, malformed payloads and unsafe resource references. Synthetic fixtures do not become production data. The existing database integration test checks parity for every snapshot, including the catalog after generation. Run `npm run test:api` and `npm run test:search` for endpoint contract, returned catalog parity, search behavior and loader state checks. Phase 5.5 covers live database and browser verification.

## Catalog-driven resource loading (Phase 6.4)

The selected disease entry supplies `resources.map` and `resources.details`. For a period collection, the shared loader validates the index's unique real calendar dates and default date, and resolves map/details only for listed periods. Data remains lazy and cached by resource path in the browser. Dataset-specific decoding remains in the disease adapters.

`publishedSnapshotPaths` derives the exact set for database sync and generated static import registration from the validated catalog and its period indexes. Duplicate, missing and reserved resource references are rejected. Unadvertised candidates are excluded; static imports are generated from the approved set, not arbitrary filesystem glob matches. Compact/detail content is still checked against accepted observations during publication. The current catalog schema and existing 108 snapshot payloads are unchanged.

Both map API routes authorize against the stored catalog and, for dated resources, the stored period index before querying the target row. Invalid syntax, the reserved catalog path, unadvertised paths and unlisted period dates return 400; a published but missing target returns 404; missing or invalid authorization metadata and database failures return sanitized 503. This introduces additional catalog/index reads per request in exchange for using the database's current publication rather than a deployment-time list. Read-only SQL permissions and transactional snapshot sync are retained. New published weeks in API mode do not require a frontend build, and static mode needs the normal snapshot preparation/build.

## Phase 7.4: Private candidate catalog

`scripts/build-measles-candidate.js` composes the existing baseline builder with the validated private Measles selection. It uses the same catalog and resource validators to generate a 110-resource candidate while preserving the 107 non-catalog baseline payloads. At Phase 7.4 the normal builder and static/hosted catalog advertised only Influenza and Dengue. `npm run prepare:measles-maps` writes only into the ignored WHO local candidates directory; do not use the isolated catalog as public authorization, a normal build input or a database sync target. See [Measles source notes](../data/raw/who/measles/README.md).

## Phase 7.7: Selected release candidate

The normal local builder now uses the selected Measles extract and emits its map/detail pair with the three-disease catalog (110 resources). The 108-resource baseline builder remains available for regression tests and rollback comparison. Only the selected extract enters the normal builder; no private candidate or history is loaded. Live deployment and database sync remain separate. See [release review](phase-7-release.md).

## Phase 7.8.3: Private CDC regional candidate

At Phase 7.8.3 the normal 110-resource, three-disease release remained national-only for Measles. `buildCdcMeaslesCandidate` composes an isolated candidate using the normal builder and existing catalog validation, with no schema or resource path change. The private candidate advertises both WHO monthly and CDC year-to-date confirmed resident metrics on the same Measles entry. Its national `observations`, national period, coverage and details remain unchanged; `regionalObservations` and `regionalCoverage.USA` describe a separate source, metric, date and scope. Two NY jurisdiction records have null `areaId` and must not color a polygon. All 52 have referenced details; only 50 have compatible map geometry. The candidate is not a public catalog or normal build input. `npm run prepare:cdc-measles-maps` stages it under ignored CDC downloads. The local visualization/transport extension follows in Phase 7.8.4.

## Phase 7.8.6 — Regional release preparation

The normal local build now uses the selected CDC extract and the same regional fields, catalog validation and 110 resource paths. No schema or loader changes are required. The private candidate still uses the national-only baseline, and owner confirmed the regional production database sync; live verification remains pending.
