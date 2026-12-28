import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { snapshotLoaders } from "../../../src/data/maps/snapshot-loaders.js";
const root = new URL("../../../dist/", import.meta.url);
const manifestPath = new URL(".vite/manifest.json", root);
test(
  "production entry has no disease datasets in its static dependency graph",
  { skip: !fs.existsSync(manifestPath) },
  () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath));
    const visited = new Set();
    function walk(key) {
      if (visited.has(key)) return;
      visited.add(key);
      for (const imported of manifest[key].imports ?? []) walk(imported);
    }
    walk("index.html");
    for (const key of visited)
      assert.doesNotMatch(key, /data\/(maps|surveillance)/);
    for (const name of [
      "influenza",
      "dengue",
      "influenza-details",
      "dengue-details",
      "measles",
      "measles-details",
      "mexico-catalog",
      "disease-catalog",
    ])
      assert.equal(manifest[`src/data/maps/${name}.json`].isDynamicEntry, true);
    assert.ok(
      Object.keys(manifest).every((key) => !key.includes("data/surveillance")),
    );
    const initialBytes = [...visited].reduce(
      (sum, key) => sum + fs.statSync(new URL(manifest[key].file, root)).size,
      0,
    );
    assert.ok(
      initialBytes < 750000,
      `Initial JavaScript budget exceeded: ${initialBytes}`,
    );
  },
);

// Only the selected Measles map/detail resources can ship, not raw or private history.
test(
  "production build contains only the 110 selected published resources and three diseases",
  { skip: !fs.existsSync(manifestPath) },
  async () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath));
    const keys = Object.keys(manifest);
    const expected = Object.keys(snapshotLoaders)
      .map((path) => `src/data/maps/${path}`)
      .sort();
    assert.equal(expected.length, 110);
    assert.deepEqual(
      keys
        .filter(
          (key) => key.startsWith("src/data/maps/") && key.endsWith(".json"),
        )
        .sort(),
      expected,
    );
    for (const path of expected)
      assert.equal(manifest[path].isDynamicEntry, true);
    assert.ok(
      keys.every(
        (key) =>
          !key.includes("data/raw/who/measles/") &&
          !key.includes("data/raw/cdc/measles/") &&
          !key.includes("data/raw/phac/measles/"),
      ),
    );
    const assetFiles = fs.readdirSync(root, { recursive: true });
    for (const path of assetFiles) {
      assert.doesNotMatch(
        path,
        /(?:^|\/)(?:LOCAL-ONLY\.json|who-measles-local\.json|cdc-measles-local\.json|phac-measles-local\.json|state-with-active\.json|404-table-web-epi-curve-data\.xlsx|403-table-web-reporting-data\.xlsx|global-mr-update\.pptx)$/,
      );
    }
    const catalogEntry = manifest["src/data/maps/disease-catalog.json"];
    const { default: builtCatalog } = await import(
      new URL(catalogEntry.file, root).href
    );
    const sourceCatalog = JSON.parse(
      fs.readFileSync(
        new URL("../../../src/data/maps/disease-catalog.json", import.meta.url),
      ),
    );
    assert.deepEqual(builtCatalog, sourceCatalog);
    assert.deepEqual(
      builtCatalog.diseases
        .find(({ id }) => id === "measles")
        .metrics.map(({ id }) => id),
      [
        "measles_cdc_confirmed_resident_cases",
        "measles_phac_confirmed_probable_cases",
        "measles_provisional_reported_cases",
      ],
    );
    assert.deepEqual(builtCatalog.diseases.map(({ id }) => id).sort(), [
      "dengue",
      "influenza",
      "measles",
    ]);
  },
);
