# Development guide

See the [root README](../README.md) for the basic setup and the [database guide](../database/README.md) for PostgreSQL, Neon and Vercel workflows.

## Script organization

Run the existing `npm run` commands from the repository root. Their names are unchanged.

| Directory                    | Purpose                                                             |
| ---------------------------- | ------------------------------------------------------------------- |
| `scripts/retrieve/`          | Official source retrieval and private staging                       |
| `scripts/prepare/`           | Source readers and observation preparation                          |
| `scripts/snapshots/`         | Catalog, map snapshot, candidate and release builders               |
| `scripts/verification/`      | Published API parity and local hosted preview                       |
| `scripts/tests/sources/`     | Source adapters, observation contracts and Python preparation tests |
| `scripts/tests/snapshots/`   | Catalog, publication, release and production build tests            |
| `scripts/tests/application/` | Globe, search, visualization and resource loading tests             |

Database import and backend API tests remain in their existing directories.

## Verification

Run the relevant tests for each change:

```sh
npm run build
npm run preview
npm run lint
node --test scripts/tests/*/*.test.js
npm run test:mexico
npm run test:shared
npm run test:dengue
npm run test:api
```

The Mexico preparation tests require Python 3. Run Prettier on changed files. Keep interface text free of dot separators. See the [roadmap](roadmap.md) for the development workflow and completion criteria.

## Loading performance

The app now loads compact, precomputed map snapshots only when their disease is selected. Detailed source records load separately when **Learn more** opens. Mexico's catalog and individual weekly snapshots are also loaded on demand. Loaded resources are cached for reuse within the session, with loading and retry states available in the interface.

The initial production JavaScript bundle decreased from approximately 11.46 MB to 0.66 MB (uncompressed, about a 94% reduction). The production manifest test enforces a 750 KB initial JavaScript budget and checks that surveillance datasets are not statically included in the entry's dependency graph. Deferred datasets still have their own download costs.

`npm run build` automatically regenerates the map snapshots before bundling. To verify the production loading budget, run `node --test scripts/tests/snapshots/loading-build.test.js` after a build.

## Automated PHAC ingestion (Phase 8.4)

Follow the [private ingestion database workflow](../database/README.md#private-phac-ingestion-archive-phase-84). Run the staged-source tests, the two ingestion database integration tests locally and on the verified Neon development branch, and the existing database integration test. Do not run new data through the ordinary published sync path; real staged PHAC releases remain local-only. Phase 8.5 will address scheduling separately.
