import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { diseases, metrics } from "../../../src/lib/surveillance/catalog.js";
import {
  DISEASE_CATALOG_VERSION,
  validateDiseaseCatalog,
} from "../../../src/lib/surveillance/diseaseCatalog.js";

const publicMetric = (id) => {
  const { name, kind, unit, definition } = metrics[id];
  return { id, name, kind, unit, definition };
};
const fixture = () => ({
  schemaVersion: DISEASE_CATALOG_VERSION,
  diseases: [
    {
      ...diseases.influenza,
      metrics: [
        publicMetric("influenza_test_positivity"),
        publicMetric("influenza_confirmed_share_classified_usmer"),
      ],
      resources: {
        map: "influenza.json",
        details: "influenza-details.json",
        periodCollections: [
          {
            id: "mexico",
            index: "mexico-catalog.json",
            mapDirectory: "mexico",
            detailDirectory: "mexico-details",
          },
        ],
      },
    },
    {
      ...diseases.dengue,
      metrics: [
        publicMetric("dengue_reported_cases"),
        publicMetric("dengue_suspected_cases"),
        publicMetric("dengue_confirmed_probable_cases"),
      ],
      resources: {
        map: "dengue.json",
        details: "dengue-details.json",
        periodCollections: [],
      },
    },
  ],
});
const read = (path) =>
  JSON.parse(
    fs.readFileSync(new URL(`../../../src/data/maps/${path}`, import.meta.url)),
  );

test("catalog contract represents the existing public disease and metric IDs and snapshot layout", () => {
  const catalog = JSON.parse(JSON.stringify(fixture()));
  assert.equal(validateDiseaseCatalog(catalog), catalog);
  for (const { resources } of catalog.diseases) {
    assert.ok(read(resources.map).observations.length);
    assert.ok(read(resources.details));
    for (const collection of resources.periodCollections) {
      const index = read(collection.index);
      for (const { periodEnd } of index.periods) {
        assert.ok(read(`${collection.mapDirectory}/${periodEnd}.json`).length);
        assert.ok(read(`${collection.detailDirectory}/${periodEnd}.json`));
      }
    }
  }
  const dengue = catalog.diseases.find(({ id }) => id === "dengue");
  assert.deepEqual(
    new Set(dengue.metrics.map(({ id }) => id)),
    new Set(
      read(dengue.resources.map).observations.map(([, row]) => row.metricId),
    ),
  );
});

test("empty catalogs are valid and the discovery contract accepts new disease IDs", () => {
  const catalog = fixture();
  assert.doesNotThrow(() =>
    validateDiseaseCatalog({ ...catalog, diseases: [] }),
  );
  // Synthetic contract example only: no claim this disease is published.
  const candidate = structuredClone(catalog.diseases[1]);
  candidate.id = "synthetic-disease";
  candidate.name = "Synthetic disease";
  candidate.aliases = [];
  candidate.metrics[0].id = "synthetic_count";
  candidate.resources.map = "synthetic.json";
  candidate.resources.details = "synthetic-details.json";
  assert.doesNotThrow(() =>
    validateDiseaseCatalog({ ...catalog, diseases: [candidate] }),
  );
});

test("catalog rejects malformed or duplicate disease, metric and resource metadata", () => {
  const invalidMutations = [
    (c) => {
      c.schemaVersion = 2;
    },
    (c) => {
      c.diseases = null;
    },
    (c) => {
      c.diseases.push(c.diseases[0]);
    },
    (c) => {
      c.diseases[0].id = "Influenza";
    },
    (c) => {
      c.diseases[0].name = " ";
    },
    (c) => {
      c.diseases[0].aliases = ["Flu", "flu"];
    },
    (c) => {
      c.diseases[0].metrics = [];
    },
    (c) => {
      c.diseases[0].metrics.push(c.diseases[0].metrics[0]);
    },
    (c) => {
      c.diseases[0].metrics[0].kind = "unknown";
    },
    (c) => {
      delete c.diseases[0].metrics[0].unit;
    },
    (c) => {
      delete c.diseases[0].resources.map;
    },
    (c) => {
      c.diseases[0].resources.details = "influenza.json";
    },
    (c) => {
      c.diseases[0].resources.periodCollections.push(
        c.diseases[0].resources.periodCollections[0],
      );
    },
    (c) => {
      c.diseases[0].resources.periodCollections[0].detailDirectory = "mexico";
    },
    (c) => {
      c.diseases[0].internalSource = ".env.local";
    },
  ];
  for (const mutate of invalidMutations) {
    const catalog = fixture();
    mutate(catalog);
    assert.throws(
      () => validateDiseaseCatalog(catalog),
      /Invalid disease catalog/,
    );
  }
});

test("catalog resources cannot be absolute URLs, paths, traversal or request queries", () => {
  for (const path of [
    "../private.json",
    "/influenza.json",
    "https://example.com/disease.json",
    "data/../private.json",
    "a%2fb.json",
    "maps\\file.json",
    "influenza.json?token=secret",
    "influenza.json\n",
    "data/raw/source.csv",
  ]) {
    const catalog = fixture();
    catalog.diseases[0].resources.map = path;
    assert.throws(
      () => validateDiseaseCatalog(catalog),
      /Invalid disease catalog/,
    );
  }
  const catalog = fixture();
  catalog.diseases[0].resources.periodCollections[0].mapDirectory =
    "../private";
  assert.throws(
    () => validateDiseaseCatalog(catalog),
    /Invalid disease catalog/,
  );
});
