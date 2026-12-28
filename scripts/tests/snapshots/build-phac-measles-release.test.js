import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildSnapshots,
  buildUsRegionalSnapshots,
} from "../../snapshots/build-snapshots.js";
import {
  buildPhacMeaslesRelease,
  releaseReview,
} from "../../snapshots/build-phac-measles-release.js";

const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const baseline = buildUsRegionalSnapshots();
const metadata = read("data/raw/phac/measles/provenance.json");
const extract = read("src/data/surveillance/phac-measles.json");

test("Canadian release changes only the Measles pair and catalog", () => {
  const release = buildSnapshots();
  assert.equal(Object.keys(release.files).length, 110);
  assert.deepEqual(Object.keys(release.files), Object.keys(baseline.files));
  for (const [path, payload] of Object.entries(release.files)) {
    if (
      ![
        "disease-catalog.json",
        "measles.json",
        "measles-details.json",
      ].includes(path)
    )
      assert.deepEqual(payload, baseline.files[path]);
    assert.deepEqual(payload, read(`src/data/maps/${path}`));
  }
  assert.deepEqual(release.bundles.slice(0, -1), baseline.bundles);
  const map = release.files["measles.json"];
  const details = release.files["measles-details.json"];
  assert.equal(map.localOnly, false);
  assert.equal(details.localOnly, false);
  assert.deepEqual(
    map.observations,
    baseline.files["measles.json"].observations,
  );
  assert.deepEqual(
    map.regionalObservations.slice(0, 52),
    baseline.files["measles.json"].regionalObservations,
  );
  for (const [id, row] of Object.entries(
    baseline.files["measles-details.json"].observations,
  ))
    assert.deepEqual(details.observations[id], row);
  assert.equal(map.regionalObservations.length, 65);
  assert.deepEqual(
    details.sourceProfiles[metadata.source.id].reuseReview,
    releaseReview,
  );
});

test("Canadian release preserves literal source totals, reporting scope and dates", () => {
  const { files, summary } = buildPhacMeaslesRelease(
    baseline,
    extract,
    metadata,
  );
  assert.equal(summary.phacRows, 13);
  assert.equal(summary.mappedZeros, 5);
  const rows = new Map(
    files["measles.json"].regionalObservations.filter(
      ([, row]) => row.countryCode === "CAN",
    ),
  );
  const details = files["measles-details.json"].observations;
  for (const [id, value] of [
    ["CA-MB", 680],
    ["CA-AB", 312],
    ["CA-ON", 38],
    ["CA-QC", 34],
    ["CA-YT", 0],
  ])
    assert.equal(rows.get(id).value, value);
  assert.equal(rows.has("CAN"), false);
  for (const row of rows.values()) {
    const detail = details[row.detailId];
    assert.equal(row.value, Number(detail.sourceDetails.num_cases));
    assert.equal(detail.provenance.valueOrigin, "source_reported");
    assert.equal(row.period.end, "2026-12-12");
    assert.equal(row.period.aggregation, "year_to_date");
  }
  assert.equal(
    [...rows.values()].reduce((sum, row) => sum + row.value, 0),
    1130,
  );
});

test("release rejects tampering with original counts, source details or scope", () => {
  for (const mutate of [
    (b) => b.observations[0].value++,
    (b) => (b.observations[0].sourceDetails.num_cases = "999"),
    (b) => (b.datasets[0].localOnly = true),
    (b) => (b.runs[0].artifactReference = "other"),
  ]) {
    const altered = structuredClone(extract);
    mutate(altered.bundle);
    assert.throws(
      () => buildPhacMeaslesRelease(baseline, altered, metadata),
      /digest mismatch/,
    );
  }
});
