import test from "node:test";
import assert from "node:assert/strict";
import {
  loadMapDataset,
  mapDataSource,
  snapshotPath,
} from "../src/lib/mapDataSource.js";
import { createMapFetch } from "../backend/map-snapshots.js";
import { createDataResource } from "../src/lib/dataResource.js";
import { buildSnapshots } from "./build-snapshots.js";

test("hosted loading is opt-in and the local database mode takes priority", () => {
  assert.equal(
    mapDataSource({ mode: "production", production: true }),
    "static",
  );
  assert.equal(
    mapDataSource({ mode: "development", hosted: "true" }),
    "static",
  );
  assert.equal(
    mapDataSource({ mode: "database", production: true, hosted: "true" }),
    "local-api",
  );
  assert.equal(
    mapDataSource({ mode: "production", production: true, hosted: "true" }),
    "hosted-api",
  );
});

test("hosted flag accepts different capitalization and surrounding whitespace", () => {
  for (const hosted of ["true", "TRUE", "True", " true\n"]) {
    assert.equal(
      mapDataSource({ mode: "production", production: true, hosted }),
      "hosted-api",
    );
  }
  for (const hosted of ["false", "FALSE", "", "1", undefined]) {
    assert.equal(
      mapDataSource({ mode: "production", production: true, hosted }),
      "static",
    );
  }
});

test("every dataset is routed to the correct hosted endpoint and returns its snapshot", async () => {
  const { files, mexicoLoaders } = buildSnapshots();
  const paths = {
    influenza: "influenza.json",
    influenzaDetails: "influenza-details.json",
    dengue: "dengue.json",
    dengueDetails: "dengue-details.json",
    mexicoCatalog: "mexico-catalog.json",
    ...mexicoLoaders,
  };
  const handler = createMapFetch(async (path) => JSON.stringify(files[path]));
  for (const [key, path] of Object.entries(paths)) {
    const actual = await loadMapDataset(key, "hosted-api", (url) => {
      assert.equal(url, `/api/maps?path=${encodeURIComponent(path)}`);
      return handler(new Request(`https://example.com${url}`));
    });
    assert.deepEqual(actual, files[path], key);
  }
});

test("local API paths stay compatible and new reporting weeks need no static loader", async () => {
  const key = "mexicoDetails:2027-01-02";
  assert.equal(snapshotPath(key), "mexico-details/2027-01-02.json");
  await loadMapDataset(key, "local-api", async (url) => {
    assert.equal(url, "/api/maps/mexico-details/2027-01-02.json");
    return Response.json({});
  });
  for (const invalid of [
    "constructor",
    "__proto__",
    "dengue:extra",
    "mexico:../secret",
  ]) {
    assert.throws(() => snapshotPath(invalid), /Unknown dataset/);
  }
});

test("hosted failures surface to the resource and retry can recover", async () => {
  let attempts = 0;
  const resource = createDataResource(() =>
    loadMapDataset("dengue", "hosted-api", async () => {
      attempts++;
      return attempts === 1
        ? new Response(null, { status: 503 })
        : Response.json({ observations: [] });
    }),
  );
  await assert.rejects(resource.load(), /HTTP 503/);
  assert.equal(resource.getSnapshot().status, "error");
  assert.deepEqual(await resource.load(), { observations: [] });
  assert.equal(resource.getSnapshot().status, "ready");
});
