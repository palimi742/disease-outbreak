import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import process from "node:process";
import hostedApi from "../api/diseases.js";
import { createDiseaseCatalogFetch } from "./disease-catalog.js";
import { mapApi } from "./maps.js";
import { DISEASE_CATALOG_PATH } from "../src/lib/surveillance/diseaseCatalog.js";

const body = fs.readFileSync(
  new URL(`../src/data/maps/${DISEASE_CATALOG_PATH}`, import.meta.url),
  "utf8",
);
const catalog = JSON.parse(body);
const request = (suffix = "", method = "GET") =>
  new Request(`https://example.com/api/diseases${suffix}`, { method });

test("catalog endpoint reads only the fixed catalog snapshot, preserving generated metadata", async () => {
  const handler = createDiseaseCatalogFetch(async (path) => {
    assert.equal(path, DISEASE_CATALOG_PATH);
    return body;
  });
  const response = await handler(request());
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), catalog);
  const empty = { schemaVersion: 1, diseases: [] };
  assert.deepEqual(
    await (
      await createDiseaseCatalogFetch(() => JSON.stringify(empty))(request())
    ).json(),
    empty,
  );
});

test("catalog rejects write methods, extra paths and query parameters before lookup", async () => {
  const handler = createDiseaseCatalogFetch(() =>
    assert.fail("Unexpected database access"),
  );
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "HEAD"]) {
    const response = await handler(request("", method));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET");
  }
  for (const suffix of [
    "?path=.env.local",
    "?disease=dengue",
    "/extra",
    "/../maps",
  ]) {
    assert.equal((await handler(request(suffix))).status, 400);
  }
});

test("missing or invalid stored catalogs and database failures return safe errors", async () => {
  const missing = await createDiseaseCatalogFetch(() => undefined)(request());
  assert.equal(missing.status, 404);
  for (const lookup of [
    () => "not JSON",
    () => JSON.stringify({ ...catalog, credential: "private" }),
    () => {
      throw new Error("private connection info");
    },
  ]) {
    const response = await createDiseaseCatalogFetch(lookup)(request());
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: "Disease catalog temporarily unavailable",
    });
  }
});

test("hosted catalog cannot fall back to localhost when credentials are absent", async () => {
  const previous = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    assert.equal((await hostedApi.fetch(request())).status, 503);
  } finally {
    if (previous !== undefined) process.env.DATABASE_URL = previous;
  }
});

test("local Vite middleware reads the same snapshot with a parameterized read-only query", async () => {
  const routes = new Map();
  const db = async (strings, ...values) => {
    assert.match(
      strings.join("?"),
      /SELECT payload::text AS body\s+FROM map_snapshots\s+WHERE path = \?/,
    );
    assert.deepEqual(values, [DISEASE_CATALOG_PATH]);
    return [{ body }];
  };
  mapApi(() => db).configureServer({
    middlewares: { use: (path, handler) => routes.set(path, handler) },
  });
  const local = routes.get("/api/diseases");
  assert.equal(typeof local, "function");
  async function call(originalUrl, method = "GET") {
    let status, result;
    await local(
      { originalUrl, method, url: "/" },
      {
        writeHead: (code) => {
          status = code;
        },
        end: (body) => {
          result = JSON.parse(body);
        },
      },
    );
    return { status, result };
  }
  assert.deepEqual(await call("/api/diseases"), {
    status: 200,
    result: catalog,
  });
  assert.equal((await call("/api/diseases?path=other.json")).status, 400);
  assert.equal((await call("/api/diseases", "POST")).status, 405);
});
