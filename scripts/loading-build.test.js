import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const root = new URL("../dist/", import.meta.url);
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
