import test from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
import hostedApi from "../api/maps.js";
import { createMapFetch, readSnapshot } from "./map-snapshots.js";
import { buildSnapshots } from "../scripts/build-snapshots.js";
import { DISEASE_CATALOG_PATH } from "../scripts/build-disease-catalog.js";

const request = (path, method = "GET") =>
  new Request(`https://example.com/api/maps?path=${encodeURIComponent(path)}`, {
    method,
  });

test("hosted map endpoint returns every map snapshot unchanged without exposing the catalog", async () => {
  const { files } = buildSnapshots();
  const fetch = createMapFetch(async (path) => JSON.stringify(files[path]));
  for (const [path, expected] of Object.entries(files)) {
    if (path === DISEASE_CATALOG_PATH) {
      // The catalog is stored with the snapshot set, but its dedicated public
      // endpoint is a separate milestone (Phase 5.3).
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
    "secrets.json",
    "dengue.json/",
    "mexico/invalid.json",
    "dengue.json\n",
  ]) {
    assert.equal((await fetch(request(path))).status, 400);
  }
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
  const missing = await createMapFetch(async () => undefined)(
    request("dengue.json"),
  );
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
