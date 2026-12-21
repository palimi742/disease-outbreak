# Development guide

See the [root README](../README.md) for the basic setup and the [database guide](../database/README.md) for PostgreSQL, Neon and Vercel workflows.

## Verification

Run the relevant tests for each change:

```sh
npm run build
npm run preview
npm run lint
node --test scripts/*.test.js
npm run test:mexico
npm run test:shared
npm run test:dengue
npm run test:api
```

The Mexico preparation tests require Python 3. Run Prettier on changed files. Keep interface text free of dot separators. See the [roadmap](roadmap.md) for the development workflow and completion criteria.

## Loading performance

The app now loads compact, precomputed map snapshots only when their disease is selected. Detailed source records load separately when **Learn more** opens. Mexico's catalog and individual weekly snapshots are also loaded on demand. Loaded resources are cached for reuse within the session, with loading and retry states available in the interface.

The initial production JavaScript bundle decreased from approximately 11.46 MB to 0.66 MB (uncompressed, about a 94% reduction). The production manifest test enforces a 750 KB initial JavaScript budget and checks that surveillance datasets are not statically included in the entry's dependency graph. Deferred datasets still have their own download costs.

`npm run build` automatically regenerates the map snapshots before bundling. To verify the production loading budget, run `node --test scripts/loading-build.test.js` after a build.
