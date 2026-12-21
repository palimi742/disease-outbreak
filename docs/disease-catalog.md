# Public disease catalog (Phase 5.1)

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

## Publication rules for Phase 5.2

- Generate metadata from the existing registry and the same validated snapshot set used for serving. Do not maintain a separate production list of names.
- Include only diseases with usable published observations and matching map/detail resources. Reported zero is usable; missing or suppressed data is not. The catalog does not promise coverage at every location.
- Include the metrics actually supported by the published resources, including additional regional or period collections. Do not advertise metrics only because they exist in ingestion history or the registry. For example, historical Canadian dengue laboratory counts and unserved incidence are not current dengue map metrics.
- Verify the existence and consistency of referenced snapshots and index entries before generating or publishing the response. Lexically safe paths are not proof a resource is public.
- Keep internal source paths, credentials, connection details and raw observations out of public discovery metadata. Publish catalog and snapshots consistently across static, local database and hosted modes.

Phase 5.1 implements the shape and structural checks only; the generator, availability checks, publication workflow, endpoints and React search integration are subsequent tasks. Visualization configuration and generic map decoding belong to Phase 6.

## Verification

Run `npm run test:catalog`. The tests verify the contract against examples using existing registry metadata and static snapshots, reject malformed payloads and unsafe resource references, and verify that new synthetic IDs and an empty catalog can be represented. The examples are test fixtures, not a production catalog or a new data source.
