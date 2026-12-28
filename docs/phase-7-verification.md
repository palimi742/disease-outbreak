# Phase 7.6 — Verification of the private Measles candidate and existing publication

Phase 7.5 was committed as `6757dd3`. Owner confirmed the requested checks passed, including the six Measles view tests and lint; screenshots verified the alias, national observation and source details, and the owner confirmed the national geography fix.

The current publication is still Influenza and Dengue (108 resources). The private Measles candidate has 110 resources. Do not copy candidate files into public output, run database sync against candidate files, or deploy. This phase verifies the two sets independently; full published Measles database parity is pending public reuse clearance and release approval.

## 1. Automated tests and normal static build

Stop running preview servers and run from the repository root:

```sh
npm run lint
npm run build
node --test scripts/tests/snapshots/loading-build.test.js
node --test scripts/tests/*/*.test.js backend/*.test.js
npm run test:mexico
```

Expected: 108 generated published snapshots; both loading/build tests pass (entry under 750 KB, exactly two published diseases, 108 lazy resources and no private source assets); the full JavaScript suite passes except the already documented Alberta historical artifact checksum failure unless independently resolved. The three Mexico Python tests pass. The existing Vite chunk-size warning remains known. Investigate any additional failures, budget regressions, or unexpected snapshot changes. Do not silently update the Alberta expected checksum.

## 2. Normal static preview and private browser verification

Run `npm run preview` and visit the printed URL. Expect only Influenza and Dengue (Measles/rubeola is absent). Verify Texas influenza 30.29%, dengue 49 cases, Sonora's separate Mexico weekly report, source details, switching, zero/missing distinction and detail loading/retry. Stop the preview.

Run `npm run prepare:measles-maps` to regenerate the private candidate. Expect 110 resources, 107 unchanged non-catalog baseline payloads, 129 mapped reports with 29 mapped explicit zeros and the same August 2026 period. Use the printed run ID:

```sh
MEASLES_CANDIDATE_ID="YOUR_RUN_ID" npm run dev:measles
```

Check Measles/rubeola search, national overview versus gray subdivisions, example positive/zero/absent values, WHO dates and attribution, and switching among all three diseases. In DevTools Network, only the candidate catalog should load at initial discovery; the Measles map loads on selection and its details on Learn more. Block the detail request on a fresh page, then unblock and retry; the map must remain visible throughout. The ordinary static catalog must remain two diseases. Private workbooks and archive are not part of preview endpoints.

## 3. Local PostgreSQL baseline

Confirm the connection is the intended local PostgreSQL database (not a Neon URL). Start PostgreSQL if needed. Run the isolated integration test and start the server:

```sh
npm run test:db
npm run dev:db
```

In another terminal:

```sh
npm run verify:api -- http://localhost:5173 local
```

Use the printed port. Expect 108 verified resources and seven rejected requests (the previous five plus unpublished Measles map/detail paths). If the existing local baseline is stale or missing, stop the server, confirm the local target, and run `npm run db:sync` before retrying. That command imports only the normal baseline. No sync is necessary if parity already passes.

## 4. Neon development and hosted-mode baseline

Check the Neon console and confirm the pooled and direct connections in the ignored local environment target the development branch, not production. Do not print or share connection strings. Run the isolated development test and start the read API:

```sh
npm run test:db:neon
npm run dev:neon
```

Then run `npm run verify:api -- http://localhost:5173 local` against the printed port. Expect 108 resources and seven rejected requests. Do not sync if already in parity. If stale, stop and review before any development sync. Use only the normal baseline and only the explicitly confirmed development branch.

The hosted-mode local preview uses a normal production build with `VITE_MAP_API=true` and the actual hosted API handlers. The verification-only script forces the **local development PostgreSQL** URL, sets sessions to read-only, probes that setting before starting, and binds to loopback. This is the same separation as Phase 5.5 (local hosted handler verification and independent Neon development parity). It does not verify the production API role or access a hosted deployment.

```sh
# Stop Neon-backed Vite first; local PostgreSQL must still be running.
VITE_MAP_API=true npm run build
npm run preview:hosted:local
# Separate terminal (use actual printed port):
npm run verify:api -- http://127.0.0.1:4173 hosted
```

Expect 108 resources and seven rejected requests. In the browser confirm only Influenza/Dengue appear, source details work, and the Network panel uses `/api/diseases` and `/api/maps?path=...`. Stop the preview and run `VITE_MAP_API=false npm run build` to restore the normal static build locally. No deployment, production credentials, or database sync.

## 5. Record results

- [x] Owner terminal screenshots verified lint, production build (108 snapshots), both manifest tests (2/2), entry JavaScript 678.87 KB, full suite 120/121 passed with only the documented Alberta historical checksum failure (no skips), and Mexico Python tests 3/3. Existing Vite chunk-size warning remains. No tracked snapshot changes.
- [x] Owner confirmed static preview and private preview disease switching; regeneration matched all candidate diagnostics (110 resources, 107 unchanged, 129 mapped reports, 29 explicit zeros, August 2026). Private server restarted successfully.
- [ ] Private browser Network/request-blocking retry observations not yet supplied; synthetic retry tests passed.
- [x] Owner confirmed expected local API parity (108 resources, seven rejected requests) after restarting the database-backed Vite server.
- [ ] Confirm isolated local PostgreSQL integration test result separately.
- [x] Owner confirmed expected Neon development integration and 108-resource parity (seven rejected requests).
- [x] Owner confirmed expected hosted API parity (108 resources, seven rejected requests) using actual hosted handlers and read-only local development PostgreSQL sessions.
- [ ] Confirm hosted preview browser switching/details; rerun lint after adding the local preview script and restore normal static build.
- [ ] Record actual results and review remaining public release gate; provide commit checkpoint. No commit, push or deployment without owner approval.

Phase 7.6 remains open until all outstanding checks are recorded.
