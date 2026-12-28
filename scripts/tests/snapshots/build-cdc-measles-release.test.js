import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildNationalSnapshots,
  buildUsRegionalSnapshots,
} from "../../snapshots/build-snapshots.js";
import {
  buildCdcMeaslesRelease,
  releaseReview,
} from "../../snapshots/build-cdc-measles-release.js";

const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const metadata = read("data/raw/cdc/measles/provenance.json");
const extract = read("src/data/surveillance/cdc-measles.json");
const baseline = buildNationalSnapshots();

test("published regional extract changes only the Measles pair and catalog", () => {
  const release = buildUsRegionalSnapshots();
  assert.equal(Object.keys(release.files).length, 110);
  assert.deepEqual(Object.keys(release.files), Object.keys(baseline.files));
  const changed = new Set([
    "disease-catalog.json",
    "measles.json",
    "measles-details.json",
  ]);
  for (const path of Object.keys(release.files)) {
    if (!changed.has(path))
      assert.deepEqual(release.files[path], baseline.files[path], path);
    if (!changed.has(path))
      assert.deepEqual(
        release.files[path],
        read(`src/data/maps/${path}`),
        path,
      );
  }
  const map = release.files["measles.json"];
  const details = release.files["measles-details.json"];
  assert.equal(map.localOnly, false);
  assert.equal(details.localOnly, false);
  assert.deepEqual(
    map.observations,
    baseline.files["measles.json"].observations,
  );
  assert.deepEqual(map.coverage, baseline.files["measles.json"].coverage);
  assert.deepEqual(map.period, baseline.files["measles.json"].period);
  for (const [id, row] of Object.entries(
    baseline.files["measles-details.json"].observations,
  )) {
    assert.deepEqual(details.observations[id], row);
  }
  assert.deepEqual(release.bundles.slice(0, -1), baseline.bundles);
});

test("published CDC rows preserve source counts and separate jurisdictions and reporting periods", () => {
  const { files, summary } = buildCdcMeaslesRelease(
    baseline,
    extract,
    metadata,
  );
  assert.equal(summary.regionalRows, 52);
  assert.equal(summary.mappedReports, 50);
  assert.equal(summary.mappedZeros, 5);
  assert.equal(summary.unmappedReports, 2);
  const map = files["measles.json"];
  const details = files["measles-details.json"];
  const rows = new Map(map.regionalObservations);
  assert.equal(rows.get("US-TX").value, 192);
  assert.equal(rows.get("US-WI").value, 2614);
  assert.equal(rows.get("US-AR").value, 0);
  assert.equal(rows.get("US-AR").status, "reported");
  assert.equal(rows.has("US-NY"), false);
  assert.equal(rows.has("USA"), false);
  assert.equal(rows.has("CA-ON"), false);
  for (const key of ["cdc-measles:ny-excluding-nyc", "cdc-measles:nyc"])
    assert.equal(rows.get(key).areaId, null);
  for (const row of rows.values()) {
    const detail = details.observations[row.detailId];
    assert.equal(row.value, Number(detail.sourceDetails.cases_calendar_year));
    assert.equal(detail.provenance.valueOrigin, "source_reported");
    assert.deepEqual(row.period, detail.period);
    assert.equal(row.period.end, "2026-12-17");
    assert.equal(row.period.aggregation, "year_to_date");
  }
  assert.equal(
    [...rows.values()].reduce((sum, row) => sum + row.value, 0),
    9191,
  );
  const profile = details.sourceProfiles[metadata.source.id];
  assert.deepEqual(profile.reuseReview, releaseReview);
  assert.match(profile.source.attribution, /freely available/);
  assert.match(profile.reuseReview.disclaimer, /not endorsed/);
  assert.equal(
    extract.bundle.runs[0].artifactHash,
    metadata.artifacts[0].sha256,
  );
  assert.equal(
    extract.bundle.runs[0].artifactReference,
    metadata.artifacts[0].url,
  );
});

test("release rejects altered counts, original fields, scope and provenance", () => {
  for (const mutate of [
    (b) => {
      b.observations[0].value += 1;
    },
    (b) => {
      b.observations[0].sourceDetails.cases_calendar_year = "999";
    },
    (b) => {
      b.datasets[0].localOnly = true;
    },
    (b) => {
      b.datasets[0].reuseReview.publicRedistributionCleared = false;
    },
    (b) => {
      b.runs[0].artifactReference = "other";
    },
    (b) => {
      [b.observations[0].value, b.observations[1].value] = [
        b.observations[1].value,
        b.observations[0].value,
      ];
    },
  ]) {
    const altered = structuredClone(extract);
    mutate(altered.bundle);
    assert.notDeepEqual(altered, extract);
    assert.throws(
      () => buildCdcMeaslesRelease(baseline, altered, metadata),
      /digest mismatch/,
    );
  }
});
