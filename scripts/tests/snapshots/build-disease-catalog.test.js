import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSnapshots } from "../../snapshots/build-snapshots.js";
import {
  buildDiseaseCatalog,
  DISEASE_CATALOG_PATH,
} from "../../snapshots/build-disease-catalog.js";
import { acceptBundle } from "../../../src/lib/surveillance/contracts.js";
import { diseases, metrics } from "../../../src/lib/surveillance/catalog.js";

const { files, bundles } = buildSnapshots();
const catalog = files[DISEASE_CATALOG_PATH];
const publications = catalog.diseases.map(({ id, resources }) => ({
  id,
  resources,
}));
const dengue = publications.find(({ id }) => id === "dengue");
const influenza = publications.find(({ id }) => id === "influenza");

test("generated catalog is identical to static output and advertises only published metrics", () => {
  assert.deepEqual(
    catalog,
    JSON.parse(
      fs.readFileSync(
        new URL(
          `../../../src/data/maps/${DISEASE_CATALOG_PATH}`,
          import.meta.url,
        ),
      ),
    ),
  );
  assert.deepEqual(buildDiseaseCatalog(files, publications, bundles), catalog);
  assert.deepEqual(
    catalog.diseases.map(({ id }) => id),
    ["dengue", "influenza", "measles"],
  );
  for (const { id, name, aliases, metrics: published } of catalog.diseases) {
    assert.equal(name, diseases[id].name);
    assert.deepEqual(aliases, diseases[id].aliases);
    for (const { id, name, kind, unit, definition } of published)
      assert.deepEqual(
        { id, name, kind, unit, definition },
        Object.fromEntries(
          ["id", "name", "kind", "unit", "definition"].map((key) => [
            key,
            metrics[id][key],
          ]),
        ),
      );
  }
  assert.deepEqual(
    catalog.diseases[0].metrics.map(({ id }) => id),
    [
      "dengue_confirmed_probable_cases",
      "dengue_reported_cases",
      "dengue_suspected_cases",
    ],
  );
  assert.deepEqual(
    catalog.diseases[1].metrics.map(({ id }) => id),
    ["influenza_confirmed_share_classified_usmer", "influenza_test_positivity"],
  );
  assert.equal(influenza.resources.periodCollections[0].id, "mexico");
  assert.deepEqual(buildDiseaseCatalog(files, [], bundles).diseases, []);
});

function singleDengue(predicate) {
  const pair = files[dengue.resources.map].observations.find(([, row]) =>
    predicate(row),
  );
  const detail = files[dengue.resources.details].observations[pair[1].detailId];
  return structuredClone({
    [dengue.resources.map]: { observations: [pair] },
    [dengue.resources.details]: {
      observations: { [pair[1].detailId]: detail },
    },
  });
}

test("reported zero qualifies; missing, suppressed and invalid observations do not", () => {
  const zero = singleDengue(
    (row) => row.status === "reported" && row.value === 0,
  );
  const [{ metrics: available }] = buildDiseaseCatalog(
    zero,
    [dengue],
    bundles,
  ).diseases;
  assert.equal(available.length, 1);
  const missing = singleDengue((row) => row.status === "missing");
  assert.deepEqual(
    buildDiseaseCatalog(missing, [dengue], bundles).diseases,
    [],
  );
  for (const status of ["suppressed", "invalid"]) {
    // Synthetic accepted revision in isolation; no source snapshots are changed.
    const candidate = structuredClone(zero);
    const row = candidate[dengue.resources.map].observations[0][1];
    const detail =
      candidate[dengue.resources.details].observations[row.detailId];
    const original = bundles.find((b) =>
      b.observations.some((o) => o.id === detail.id),
    );
    const bundle = structuredClone(original);
    bundle.observations = bundle.observations.filter((o) => o.id === detail.id);
    for (const observation of [row, detail, bundle.observations[0]]) {
      observation.status = status;
      observation.value = null;
    }
    assert.deepEqual(
      buildDiseaseCatalog(candidate, [dengue], [acceptBundle(bundle)]).diseases,
      [],
    );
  }
});

test("catalog includes regional/period metrics only if the corresponding resources are supplied", () => {
  const mainOnly = {
    ...influenza,
    resources: { ...influenza.resources, periodCollections: [] },
  };
  const result = buildDiseaseCatalog(files, [mainOnly], bundles);
  assert.deepEqual(
    result.diseases[0].metrics.map(({ id }) => id),
    ["influenza_test_positivity"],
  );
  assert.deepEqual(result.diseases[0].resources.periodCollections, []);
});

test("broken map/detail references or unverified observations abort catalog generation", () => {
  const single = singleDengue((row) => row.status === "reported");
  for (const mutate of [
    (f) => {
      delete f[dengue.resources.details];
    },
    (f) => {
      f[dengue.resources.details].observations = {};
    },
    (f) => {
      f[dengue.resources.map].observations[0][1].value += 1;
    },
    (f) => {
      f[dengue.resources.map].observations.push(
        f[dengue.resources.map].observations[0],
      );
    },
    (f) => {
      const detail = Object.values(f[dengue.resources.details].observations)[0];
      detail.id = "unverified";
    },
    (f) => {
      const row = f[dengue.resources.map].observations[0][1];
      const detail = f[dengue.resources.details].observations[row.detailId];
      row.metricId = detail.metricId = "dengue_reported_incidence";
    },
    (f) => {
      f[dengue.resources.details].observations.extra = {};
    },
  ]) {
    const candidate = structuredClone(single);
    mutate(candidate);
    assert.throws(
      () => buildDiseaseCatalog(candidate, [dengue], bundles),
      /Cannot publish disease catalog/,
    );
  }
});

test("missing or invalid indexed period resources abort catalog generation", () => {
  const collection = influenza.resources.periodCollections[0];
  const index = files[collection.index];
  const period = index.periods[0].periodEnd;
  const missing = { ...files };
  delete missing[`${collection.detailDirectory}/${period}.json`];
  assert.throws(
    () => buildDiseaseCatalog(missing, [influenza], bundles),
    /missing snapshot/,
  );
  for (const invalid of [
    { ...index, defaultPeriodEnd: "2000-01-01" },
    { ...index, periods: [...index.periods, index.periods[0]] },
    { ...index, periods: [{ periodEnd: "2026-02-30" }] },
  ]) {
    assert.throws(
      () =>
        buildDiseaseCatalog(
          { ...files, [collection.index]: invalid },
          [influenza],
          bundles,
        ),
      /Cannot publish disease catalog/,
    );
  }
});
