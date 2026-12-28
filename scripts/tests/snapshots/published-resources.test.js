import test from "node:test";
import assert from "node:assert/strict";
import { buildSnapshots } from "../../snapshots/build-snapshots.js";
import {
  findPublishedResource,
  indexedPeriodPath,
  publishedSnapshotPaths,
  validatePeriodIndex,
} from "../../../src/lib/surveillance/publishedResources.js";
import {
  DISEASE_CATALOG_PATH,
  validateDiseaseCatalog,
} from "../../../src/lib/surveillance/diseaseCatalog.js";

const { files } = buildSnapshots();
const catalog = files[DISEASE_CATALOG_PATH];
const collection = catalog.diseases.find(({ id }) => id === "influenza")
  .resources.periodCollections[0];
const index = files[collection.index];

test("the exact publication set excludes unadvertised files", () => {
  const paths = publishedSnapshotPaths(catalog, {
    ...files,
    "unpublished.json": {},
  });
  assert.equal(paths.length, 110);
  assert.deepEqual(new Set(paths), new Set(Object.keys(files)));
  assert.ok(!paths.includes("unpublished.json"));
  const missing = { ...files };
  delete missing[collection.index];
  assert.throws(
    () => publishedSnapshotPaths(catalog, missing),
    /missing published resource/,
  );
});

test("period paths depend on an explicit valid index rather than a filename pattern", () => {
  const period = index.defaultPeriodEnd;
  assert.equal(
    indexedPeriodPath(collection, index, period, "map"),
    `mexico/${period}.json`,
  );
  assert.equal(
    indexedPeriodPath(collection, index, period, "details"),
    `mexico-details/${period}.json`,
  );
  assert.equal(indexedPeriodPath(collection, index, "2000-01-01", "map"), null);
  assert.equal(indexedPeriodPath(collection, null, period, "map"), null);
  assert.throws(
    () =>
      validatePeriodIndex({
        periods: [{ periodEnd: "2026-02-30" }],
        defaultPeriodEnd: "2026-02-30",
      }),
    /Invalid/,
  );
  assert.throws(
    () =>
      validatePeriodIndex({
        ...index,
        periods: [...index.periods, index.periods[0]],
      }),
    /duplicate/,
  );
  assert.equal(findPublishedResource(catalog, "unpublished.json"), null);
  assert.equal(findPublishedResource(catalog, DISEASE_CATALOG_PATH), null);
  assert.deepEqual(findPublishedResource(catalog, `mexico/${period}.json`), {
    path: `mexico/${period}.json`,
    index: collection.index,
    periodEnd: period,
  });
});

test("published resource addresses cannot collide or bypass an indexed collection", () => {
  for (const path of [
    "disease-catalog.json",
    "influenza.json",
    "mexico/2027-01-02.json",
  ]) {
    const invalid = structuredClone(catalog);
    invalid.diseases[0].resources.map = path;
    assert.throws(
      () => validateDiseaseCatalog(invalid),
      /Invalid disease catalog/,
    );
  }
});
