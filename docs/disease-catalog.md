# Public disease catalog (Phases 5.1–5.2)

The existing surveillance registry (`src/lib/surveillance/catalog.js`) defines disease and metric identities for ingestion and storage. The public discovery catalog describes the subset actually available to explore on the globe. Knowing a disease's name or storing a historical observation does not establish map availability.

## Version 1 response

The executable validator is `validateDiseaseCatalog` in `src/lib/surveillance/diseaseCatalog.js`. The same JSON response will be used by the future `GET /api/diseases` endpoint and offline static development. The following is an abbreviated example of a valid catalog containing only influenza; it illustrates the contract, not the generated production response.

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

For period collections the index supplies valid period-end dates; the current Mexico format uses `<directory>/<periodEnd>.json`. The client must not accept arbitrary period values as resource authorization. Existing static and API map loaders continue to resolve the actual paths. The catalog does not replace the map API allowlist or its read-only database permissions.

## Publication rules

- Generate metadata from the existing registry and the same validated snapshot set used for serving. Do not maintain a separate production list of names.
- Include only diseases with usable published observations and matching map/detail resources. Reported zero is usable; missing or suppressed data is not. The catalog does not promise coverage at every location.
- Include the metrics actually supported by the published resources, including additional regional or period collections. Do not advertise metrics only because they exist in ingestion history or the registry. For example, historical Canadian dengue laboratory counts and unserved incidence are not current dengue map metrics.
- Verify the existence and consistency of referenced snapshots and index entries before generating or publishing the response. Lexically safe paths are not proof a resource is public.
- Keep internal source paths, credentials, connection details and raw observations out of public discovery metadata. Publish catalog and snapshots consistently across static, local database and hosted modes.

## Catalog generation and publication (Phase 5.2)

`buildSnapshots()` registers each disease's map/detail resources as it emits them. `scripts/build-disease-catalog.js` resolves their selected records against the accepted observation bundles, checks the map/detail references and values, verifies indexed period resources, and derives membership and metric IDs from reported observations. Missing, invalid and suppressed records cannot qualify a disease or metric. A reported zero can qualify. Invalid references fail generation instead of silently advertising unavailable data. Names, aliases and metric metadata come from the existing surveillance registry.

`npm run prepare:maps` writes the resulting `src/data/maps/disease-catalog.json` along with the other snapshots. The production build runs the same preparation automatically. The database sync consumes the same `buildSnapshots()` result and stores the catalog under the `disease-catalog.json` key in `map_snapshots`, in the existing transaction with the map and detail snapshots. No new database migration is required. Static output is staged before replacement, with the generated catalog written last; the filesystem replacements are not a single atomic transaction.

The current generated catalog contains influenza and dengue, with two and three published metrics respectively. Mexico's weekly resources are represented as an influenza period collection. The historical Canadian NML dengue metric and incidence are excluded. The public API allowlist and React search remain unchanged; the next step is the dedicated catalog endpoint in Phase 5.3. Deployment and database sync remain explicit operations. Visualization configuration and generic map decoding belong to Phase 6.

## Verification

Run `npm run test:catalog`. The tests verify the contract, generated catalog parity with static snapshots, actual published metrics, reported-zero versus unavailable values, missing map/detail/index resources, mismatched observations, malformed payloads and unsafe resource references. Synthetic fixtures do not become production data. The existing database integration test checks parity for every snapshot, including the catalog after generation.
