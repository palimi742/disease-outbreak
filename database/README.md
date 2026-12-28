# Disease Tracker on PostgreSQL

The globe has two local data modes. `npm run dev` uses files. `npm run dev:db` starts Vite with a read-only map API backed by PostgreSQL. Both use the same selectors in [build-snapshots.js](../scripts/snapshots/build-snapshots.js). Production uses files by default, or the hosted API when explicitly enabled.

## Local workflow

Run shell commands from the project root. If the terminal shows `disease_tracker=#`, use `\q` to leave psql first.

1. Start PostgreSQL if stopped with `brew services run postgresql@17`. To disable a previous automatic startup, use `brew services stop postgresql@17` first.
2. On a fresh Mac, install dependencies with `npm ci` and create the database once with `createdb disease_tracker`.
3. Run `npm run db:sync` to apply new migrations and load the prepared surveillance data.
4. Run `npm run dev:db` and open the printed local URL. Try `/api/maps/dengue.json` and `/api/diseases` on that same server.
5. Stop Vite with Control-C. Stop the shared PostgreSQL server with `brew services stop postgresql@17` when no projects need it.

The server uses 127.0.0.1 port 5432 and your local account by default. To use another database, set DATABASE_URL in the server shell. Keep credentials out of frontend variables and source control.

## Neon development

After linking the intended Neon project, run `neon env pull --service postgres --file .env.local`. The file is ignored by Git. Keep both connection strings private. Test migrations on a development branch before syncing production; check which branch is linked before running any cloud commands.

- `npm run test:db:neon` runs the database integration test in an isolated temporary schema using the direct connection.
- `npm run db:sync:neon` applies migrations and imports snapshots into the linked cloud database using the direct connection.
- `npm run dev:neon` uses the pooled connection for the local read API.

The ordinary local commands are unchanged. These explicit cloud commands reject missing or non-Neon connection strings instead of silently using local PostgreSQL.

## Hosted map API (Vercel)

`api/maps.js` is a Vercel Node.js function that shares the local API's snapshot query and validation. It accepts `GET /api/maps?path=dengue.json` and the other published snapshot names, including `mexico/2026-12-12.json`. Other methods return 405; an invalid path returns 400, a missing snapshot 404, and a database failure 503. Responses do not expose credentials or SQL errors.

The function requires a server-only, pooled `DATABASE_URL`. Before deploying, provision a dedicated read-only database role with access to `map_snapshots`, and configure separate production and preview credentials through Vercel. Never use `VITE_DATABASE_URL` or commit a connection string. The local Vite endpoint (`/api/maps/dengue.json`) remains unchanged. Run `npm run test:api` to exercise the request/response contract without accessing PostgreSQL.

To enable the hosted API in a production build, set the public build variable `VITE_MAP_API` to `true` in the same Vercel environment as its server-only `DATABASE_URL`. Redeploy for the build flag to take effect. Without the flag, static loading is preserved; with the flag, API errors are surfaced rather than silently showing potentially stale static data. Keep the preview flag disabled until preview-specific database credentials are ready.

After deployment, verify `/api/maps?path=dengue.json` and `/api/maps?path=influenza.json` return JSON, then use the browser Network panel to confirm the globe requests both endpoints and their detail snapshots. Published weeks are resolved from the catalog and period index served by the API, not restricted to weeks available at build time. The map API checks the stored catalog and exact indexed date before reading the target snapshot. No schema migration is needed; a catalog-bearing database is required.

## Disease catalog endpoint

`GET /api/diseases` returns the generated disease catalog from `map_snapshots` in both local and hosted database modes. It uses the same read-only database permissions as the map API; no new table or migration is needed. The static mode reads the equivalent generated JSON. The endpoint accepts only GET with no extra path or query parameters. Missing catalog data returns 404 and search displays a retry state; an invalid catalog or database failure returns 503.

**Deployment order:** run the validated snapshot sync on the intended database before deploying the new frontend/API. First verify on the Neon development branch (`npm run db:sync:neon`, then `npm run dev:neon`); only after verification repeat the approved production sync and deploy. Check `/api/diseases` returns the catalog containing influenza and dengue. The previously deployed frontend can continue reading its map snapshots during the sync.

### Verify published responses

After synchronization, run the live endpoint parity check against the intended server. The script reads all generated catalog, map and detail resources, verifies their response status and contents, and confirms arbitrary snapshot paths and unindexed period dates are rejected. It makes only GET requests and does not need a database connection string.

```sh
# While the local database-backed Vite server is running:
npm run verify:api -- http://localhost:5173 local
# After a hosted deployment (run from the matching snapshot build):
npm run verify:api -- https://disease-outbreak-nu.vercel.app hosted
```

## Explore in psql

Connect with `psql -d disease_tracker`. List tables with `\dt`, views with `\dv`, and inspect a table with `\d series`.

```sql
SELECT disease_id, count(*) AS measurements
FROM observations
GROUP BY disease_id;

SELECT location_name, period_start, period_end, value, status
FROM observations
WHERE dataset_id = 'cdc-arbonet-dengue'
  AND location_id IN ('US-TX', 'country:USA')
ORDER BY period_end DESC, location_id;
```

## How the tables fit together

```mermaid
flowchart TD
  D["Diseases"] --> A["Datasets"]
  S["Sources"] --> A
  A --> M["Dataset metrics"]
  K["Metrics"] --> M
  M --> X["Series"]
  L["Locations"] --> X
  F["Definitions"] --> X
  A --> R["Ingestion runs"]
  X --> O["Observation revisions"]
  R --> O
```

Each arrow goes from a parent to its children. A disease can appear in many locations and each location can report multiple diseases. A series ties a location to a dataset, metric, definition and reporting dimensions. For example, Texas has separate series for influenza positivity and dengue case counts. Full state codes can be shared across datasets. Partial coverage such as New York excluding NYC retains a separate ID.

One series can have many periods. An ingestion run identifies which snapshot supplied each revision. The observations view selects the last locally imported revision for each series and full reporting period. This may include historical or missing records. Check status before interpreting a value. A reported zero and a missing NULL have different meanings.

## Refresh and verification

After preparing new source files, run `npm run prepare:maps` for static files and `npm run db:sync` for PostgreSQL. Reload the browser to clear its resource cache. Imports validate entire bundles and use one transaction. Replaying a run with different content requires a new run ID. Add future numbered SQL files under migrations instead of editing applied migrations.

The map_snapshots table stores precomputed responses for compact maps and deferred details. The API reads these responses directly. Editing a revision by hand will not recompute the map. Only prepared observations are imported, so earlier raw records excluded by source preparation are outside this history. Refreshes are manual.

Run `npm run test:db` with permission to create a temporary schema. The test checks the migrations, repeated imports, snapshot parity, rollback and synthetic corrections in isolation, then removes its own schema.
