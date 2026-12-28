import test from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
import hostedApi from "../api/maps.js";
import { createMapFetch, readSnapshot } from "./map-snapshots.js";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
import { DISEASE_CATALOG_PATH } from "../scripts/snapshots/build-disease-catalog.js";

const { files } = buildSnapshots();
const readPublished = async (path) =>
  Object.hasOwn(files, path) ? JSON.stringify(files[path]) : undefined;

const request = (path, method = "GET") =>
  new Request(`https://example.com/api/maps?path=${encodeURIComponent(path)}`, {
    method,
  });

test("hosted map endpoint returns every map snapshot unchanged without exposing the catalog", async () => {
  const fetch = createMapFetch(readPublished);
  for (const [path, expected] of Object.entries(files)) {
    if (path === DISEASE_CATALOG_PATH) {
      // Catalog access is isolated to the dedicated /api/diseases endpoint.
      assert.equal((await fetch(request(path))).status, 400);
      continue;
    }
    const response = await fetch(request(path));
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /application\/json/);
    assert.deepEqual(await response.json(), expected, path);
  }
});

test("invalid and write requests are rejected before database access", async () => {
  const fetch = createMapFetch(() => assert.fail("Unexpected database access"));
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "HEAD"]) {
    const response = await fetch(request("dengue.json", method));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET");
  }
  for (const path of [
    "",
    "../../.env.local",
    "dengue.json/",
    "dengue.json\n",
  ]) {
    assert.equal((await fetch(request(path))).status, 400);
  }
  const guarded = createMapFetch(async (path) => {
    assert.equal(path, DISEASE_CATALOG_PATH);
    return readPublished(path);
  });
  for (const path of [
    "secrets.json",
    "mexico/invalid.json",
    "measles-history.json",
    "who-measles-local.json",
  ])
    assert.equal((await guarded(request(path))).status, 400);
  const duplicate = new Request(
    "https://example.com/api/maps?path=dengue.json&path=influenza.json",
  );
  assert.equal((await fetch(duplicate)).status, 400);
});

test("hosted API fails safely without server credentials", async () => {
  const previous = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    const response = await hostedApi.fetch(request("dengue.json"));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: "Surveillance data temporarily unavailable",
    });
  } finally {
    if (previous !== undefined) process.env.DATABASE_URL = previous;
  }
});

test("missing snapshots and database failures have safe JSON responses", async () => {
  const missing = await createMapFetch(async (path) =>
    path === DISEASE_CATALOG_PATH ? readPublished(path) : undefined,
  )(request("dengue.json"));
  assert.equal(missing.status, 404);
  const failing = await createMapFetch(async () => {
    throw new Error("private database connection info");
  })(request("dengue.json"));
  assert.equal(failing.status, 503);
  assert.equal(failing.headers.get("cache-control"), "no-store");
  assert.deepEqual(await failing.json(), {
    error: "Surveillance data temporarily unavailable",
  });
});

test("published paths and indexed dates authorize new resources without disease-specific rules", async () => {
  const catalog = structuredClone(files[DISEASE_CATALOG_PATH]);
  const entry = catalog.diseases[0];
  entry.id = "synthetic";
  entry.resources = {
    map: "synthetic/map.json",
    details: "synthetic/details.json",
    periodCollections: [
      {
        id: "history",
        index: "synthetic/index.json",
        mapDirectory: "history/maps",
        detailDirectory: "history/details",
      },
    ],
  };
  catalog.diseases = [entry];
  const index = {
    periods: [{ periodEnd: "2027-01-02" }],
    defaultPeriodEnd: "2027-01-02",
  };
  const lookedUp = [];
  const handler = createMapFetch(async (path) => {
    lookedUp.push(path);
    if (path === DISEASE_CATALOG_PATH) return JSON.stringify(catalog);
    if (path === entry.resources.periodCollections[0].index)
      return JSON.stringify(index);
    return '{"value":0}';
  });
  assert.equal((await handler(request(entry.resources.map))).status, 200);
  assert.equal(
    (await handler(request("history/details/2027-01-02.json"))).status,
    200,
  );
  assert.equal(
    (await handler(request("history/details/2027-01-09.json"))).status,
    400,
  );
  assert.equal((await handler(request("dengue.json"))).status, 400);
  assert.equal((await handler(request("secrets.json"))).status, 400);
  assert.ok(!lookedUp.includes("history/details/2027-01-09.json"));
  assert.ok(!lookedUp.includes("dengue.json"));
  assert.ok(!lookedUp.includes("secrets.json"));
});

test("snapshot query binds the path as a SQL parameter", async () => {
  const db = async (strings, ...values) => {
    assert.match(
      strings.join("?"),
      /SELECT payload::text AS body\s+FROM map_snapshots\s+WHERE path = \?/,
    );
    assert.deepEqual(values, ["dengue.json"]);
    return [{ body: '{"value":0}' }];
  };
  assert.equal(await readSnapshot(db, "dengue.json"), '{"value":0}');
});
