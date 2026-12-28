import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import {
  worldwideDengueRows,
  regionalDengueRows,
} from "../../../src/lib/surveillance/dengueSelection.js";
import {
  dengueForArea,
  dengueCardExplanation,
  dengueFreshness,
  dengueAreaColor,
} from "../../../src/lib/surveillance/dengueView.js";
import { NO_DATA_COLOR } from "../../../src/lib/influenza.js";
const read = (path) =>
  fs.readFileSync(new URL(`../../../${path}`, import.meta.url));
const json = (path) => JSON.parse(read(path));
const review = json("data/raw/canada/dengue/review.json");
const bundles = json("src/data/surveillance/north-america-dengue.json");
test("2026 selection excludes Canada's older national count while retaining it in source history", () => {
  const original = JSON.stringify(bundles);
  assert.equal(worldwideDengueRows(bundles, 2026).get("CAN"), undefined);
  assert.equal(worldwideDengueRows(bundles, 2026).get("USA").value, 1814);
  assert.equal(worldwideDengueRows(bundles, 2025).get("CAN").value, 48);
  assert.equal(JSON.stringify(bundles), original);
  const oldStates = structuredClone(bundles[0]);
  oldStates.observations.forEach((row) => {
    row.period.year = 2025;
    row.period.start = "2025-01-01";
    row.period.end = "2025-12-15";
    row.value = 0;
  });
  assert.equal(regionalDengueRows([oldStates], 2026).size, 0);
  assert.equal(regionalDengueRows([oldStates], 2025).size, 51);
});
test("all 13 Canadian subdivisions stay unavailable without verified 2026 province counts", () => {
  const geography = json("src/data/geography/north-america-regions.json");
  const provinces = geography.objects.regions.geometries.filter(
    (area) => area.properties.adm0_a3 === "CAN",
  );
  assert.equal(provinces.length, 13);
  assert.equal(review.reportingYear, 2026);
  assert.deepEqual(review.acceptedProvincialSources, []);
  const observations = new Map([
    ...worldwideDengueRows(bundles, 2026),
    ...regionalDengueRows(bundles, 2026),
  ]);
  for (const province of provinces) {
    assert.equal(dengueForArea(province, observations), undefined);
    assert.equal(dengueAreaColor(province, observations), NO_DATA_COLOR);
    assert.match(
      dengueCardExplanation(undefined, "", province),
      /No verified 2026 province-level/,
    );
    assert.match(
      dengueFreshness(undefined, {}, province, {
        reportingYear: 2026,
        provinceReviewDate: review.checkedOn,
      }),
      /2026-12-17.*not zero/,
    );
  }
});
test("historical provincial evidence is checksum preserved and explicitly outside the 2026 map", () => {
  const metadata = json("data/raw/canada/dengue/provenance.json");
  for (const artifact of metadata.artifacts)
    assert.equal(
      createHash("sha256").update(read(artifact.path)).digest("hex"),
      artifact.sha256,
    );
  assert.deepEqual(
    metadata.sources.map((source) => [
      source.areaId,
      source.year,
      source.value,
    ]),
    [
      ["CA-AB", 2024, 173],
      ["CA-PE", 2025, 0],
    ],
  );
  assert.ok(
    metadata.sources.every((source) => source.year < review.reportingYear),
  );
});
