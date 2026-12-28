import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import {
  loadDiseaseCatalog,
  searchDiseases,
} from "../../../src/lib/diseaseCatalogData.js";
import { createDataResource } from "../../../src/lib/dataResource.js";
import { createDiseaseCatalogFetch } from "../../../backend/disease-catalog.js";

const catalog = JSON.parse(
  fs.readFileSync(
    new URL("../../../src/data/maps/disease-catalog.json", import.meta.url),
  ),
);
const ids = (query, diseases = catalog.diseases) =>
  searchDiseases(diseases, query).map((disease) => disease.id);

test("search discovers published names and aliases, not the old hardcoded list", () => {
  assert.deepEqual(ids("  FLU  "), ["influenza"]);
  assert.deepEqual(ids("Dengue FEVER"), ["dengue"]);
  assert.deepEqual(ids(""), ["dengue", "influenza", "measles"]);
  for (const term of ["malaria", "cholera", "covid-19"])
    assert.deepEqual(ids(term), []);
  assert.deepEqual(ids("measles"), ["measles"]);
  assert.deepEqual(ids("rubeola"), ["measles"]);
  assert.deepEqual(ids("flu", []), []);
  // New names and IDs are discoverable without editing the search implementation.
  assert.deepEqual(
    ids("new alias", [
      { id: "synthetic", name: "Example", aliases: ["new alias"] },
    ]),
    ["synthetic"],
  );
  assert.deepEqual(
    ids("flu", [{ ...catalog.diseases[1], name: "Seasonal influenza" }]),
    ["influenza"],
  );
});

test("catalog loads identically through static, local API and hosted API modes", async () => {
  const handler = createDiseaseCatalogFetch(() => JSON.stringify(catalog));
  const staticResult = await loadDiseaseCatalog(
    "static",
    () => assert.fail("Static mode should not fetch"),
    () => catalog,
  );
  assert.deepEqual(staticResult, catalog);
  for (const source of ["local-api", "hosted-api"]) {
    const result = await loadDiseaseCatalog(
      source,
      (url) => {
        assert.equal(url, "/api/diseases");
        return handler(new Request(`https://example.com${url}`));
      },
      () => assert.fail("API mode cannot use bundled fallback"),
    );
    assert.deepEqual(result, staticResult);
  }
});

test("catalog resource exposes loading/error/retry, no fallback or stale search options", async () => {
  let calls = 0;
  const resource = createDataResource(() =>
    loadDiseaseCatalog(
      "hosted-api",
      async () => {
        calls++;
        if (calls === 1) return new Response(null, { status: 404 });
        if (calls === 2) return Response.json({ schemaVersion: 999 });
        return Response.json(catalog);
      },
      () => assert.fail("No silent static fallback"),
    ),
  );
  const first = resource.load();
  assert.equal(resource.getSnapshot().status, "loading");
  await assert.rejects(first, /HTTP 404/);
  assert.equal(resource.getSnapshot().status, "error");
  assert.equal(resource.getSnapshot().data, null);
  await assert.rejects(resource.load(), /Invalid disease catalog/);
  assert.equal(resource.getSnapshot().status, "error");
  assert.deepEqual(await resource.load(), catalog);
  assert.equal(resource.getSnapshot().status, "ready");
  assert.deepEqual(await resource.load(), catalog);
  assert.equal(calls, 3);
});

test("search renders distinct loading, retry and empty-catalog messages; selected header uses catalog name", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  try {
    const { default: Search } = await server.ssrLoadModule(
      "/src/components/DiseaseSearch.jsx",
    );
    const { default: Header } = await server.ssrLoadModule(
      "/src/components/AppHeader.jsx",
    );
    const { datasetResource } = await server.ssrLoadModule(
      "/src/lib/datasetLoaders.js",
    );
    const render = (state) =>
      renderToStaticMarkup(React.createElement(Search, { catalog: state }));
    assert.match(render({ status: "idle" }), /Loading diseases/);
    assert.match(render({ status: "loading" }), /Loading diseases/);
    const error = render({ status: "error", retry: () => {} });
    assert.match(error, /Could not load available diseases/);
    assert.match(error, /<button[^>]*>Retry<\/button>/);
    assert.doesNotMatch(error, /No matching diseases|No published diseases/);
    assert.match(
      render({ status: "ready", data: { diseases: [] } }),
      /No published diseases available/,
    );
    const resource = datasetResource("diseaseCatalog");
    assert.deepEqual(await resource.load(), catalog);
    const ready = render(resource.getSnapshot());
    assert.doesNotMatch(
      ready,
      /Loading diseases|Could not load|No published diseases/,
    );
    const html = renderToStaticMarkup(
      React.createElement(Header, {
        catalog: resource.getSnapshot(),
        selectedDisease: { id: "influenza", name: "Seasonal flu" },
      }),
    );
    assert.match(html, /Currently viewing:/);
    assert.match(html, /Seasonal flu/);
    assert.doesNotMatch(html, /Measles|Cholera|COVID-19/);
    assert.equal(
      datasetResource("influenza.json").getSnapshot().status,
      "idle",
    );
    assert.equal(datasetResource("dengue.json").getSnapshot().status, "idle");
    assert.equal(datasetResource("measles.json").getSnapshot().status, "idle");
  } finally {
    await server.close();
  }
});
