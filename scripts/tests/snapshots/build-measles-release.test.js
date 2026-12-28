import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildBaselineSnapshots,
  buildSnapshots,
} from "../../snapshots/build-snapshots.js";
import { buildMeaslesRelease } from "../../snapshots/build-measles-release.js";

const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const metadata = read("data/raw/who/measles/provenance.json");
const extract = read("src/data/surveillance/measles.json");
const codes = read("src/data/geography/country-codes.json");
const world = read("src/data/geography/countries-110m.json");
const mappedCodes = new Set(
  world.objects.countries.geometries
    .map((g) => g.properties?.adm0_a3 ?? codes[String(g.id).padStart(3, "0")])
    .filter(Boolean),
);

test("normal publication adds two Measles resources without changing the 107 baseline payloads", () => {
  const baseline = buildBaselineSnapshots();
  const release = buildSnapshots();
  assert.equal(Object.keys(baseline.files).length, 108);
  assert.equal(Object.keys(release.files).length, 110);
  for (const [path, payload] of Object.entries(baseline.files))
    if (path !== "disease-catalog.json")
      assert.deepEqual(release.files[path], payload, path);
  assert.deepEqual(
    release.files["disease-catalog.json"].diseases.filter(
      ({ id }) => id !== "measles",
    ),
    baseline.files["disease-catalog.json"].diseases,
  );
  for (const path of [
    "measles.json",
    "measles-details.json",
    "disease-catalog.json",
  ])
    assert.deepEqual(release.files[path], read(`src/data/maps/${path}`));
});

test("published extract contains only original selected month totals, never history or rubella fields", () => {
  const { bundle, map, details } = buildMeaslesRelease(
    extract,
    metadata,
    mappedCodes,
  );
  assert.equal(bundle.observations.length, 135);
  assert.equal(bundle.series.length, 135);
  assert.equal(bundle.locations.length, 135);
  assert.equal(map.localOnly, false);
  assert.equal(details.localOnly, false);
  assert.equal(map.coverage.mappedReports, 129);
  assert.equal(map.coverage.mappedZeros, 29);
  assert.equal(map.period.start, "2026-08-01");
  assert.equal(map.period.end, "2026-08-31");
  const rows = new Map(map.observations);
  assert.equal(rows.get("USA").value, 700);
  assert.equal(rows.get("CAN").value, 4);
  assert.equal(rows.get("CHL").value, 0);
  assert.equal(rows.has("US-TX"), false);
  for (const row of bundle.observations) {
    assert.deepEqual(row.period, map.period);
    assert.equal(
      row.value,
      row.sourceDetails["Measles \ntotal"] === null
        ? null
        : Number(row.sourceDetails["Measles \ntotal"]),
    );
    assert.equal(Object.keys(row.sourceDetails).length, 5);
  }
  assert.equal(
    details.sourceProfiles[metadata.source.id].reuseReview
      .writtenAuthorizationObtained,
    false,
  );
});

test("release rejects count drift, historical records, extra source fields and private scope", () => {
  for (const mutate of [
    (x) => {
      x.bundle.observations[0].value += 1;
    },
    (x) => {
      x.bundle.observations[0].period.start = "2025-08-01";
    },
    (x) => {
      x.bundle.observations[0].sourceDetails["Rubella Total"] = "1";
    },
    (x) => {
      x.bundle.datasets[0].localOnly = true;
    },
    (x) => {
      x.bundle.datasets[0].reuseReview.writtenAuthorizationObtained = true;
    },
    (x) => {
      x.coverage.mappedZeros += 1;
    },
  ]) {
    const altered = structuredClone(extract);
    mutate(altered);
    assert.throws(() => buildMeaslesRelease(altered, metadata, mappedCodes));
  }
});
