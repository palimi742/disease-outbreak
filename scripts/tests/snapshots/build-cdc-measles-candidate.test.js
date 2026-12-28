import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  adaptCdcMeasles,
  cdcMeaslesDiagnostics,
} from "../../../src/lib/surveillance/cdcMeasles.js";
import {
  buildNationalSnapshots,
  buildSnapshots,
} from "../../snapshots/build-snapshots.js";
import { buildCdcMeaslesCandidate } from "../../snapshots/build-cdc-measles-candidate.js";
import { buildDiseaseCatalog } from "../../snapshots/build-disease-catalog.js";

const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const pinned = read("data/raw/cdc/measles/provenance.json");
const geometry = read("src/data/geography/north-america-regions.json");
const baseline = buildNationalSnapshots();
const catalogPath = "disease-catalog.json";
const mapPath = "measles.json";
const detailsPath = "measles-details.json";
const metricId = "measles_cdc_confirmed_resident_cases";

function fixture() {
  // Synthetic count fields, using only the existing geometry names.
  const names = geometry.objects.regions.geometries
    .filter((g) => g.properties.adm0_a3 === "USA")
    .map((g) => g.properties.name);
  names.push("New York City");
  const raw = {
    general: { introText: pinned.cutoffLabel },
    dataFileName: pinned.dataFileName,
    data: ["2024", "2025", "2026", "Cases in the last 4 weeks"].flatMap(
      (year) =>
        names.map((geography) => ({
          geography,
          year,
          cases_calendar_year:
            year === "2026" ? (geography === "Texas" ? "0" : "3") : "100",
          cases_2026: geography === "Texas" ? "0" : "3",
        })),
    ),
  };
  const diagnostics = cdcMeaslesDiagnostics(
    adaptCdcMeasles(raw, pinned, geometry),
  );
  const metadata = { ...pinned, expectedDiagnostics: diagnostics };
  const bundle = adaptCdcMeasles(raw, metadata, geometry);
  return {
    local: { localOnly: true, metadata, bundle, diagnostics },
    metadata,
    raw,
  };
}
const build = ({ local, metadata, raw } = fixture()) =>
  buildCdcMeaslesCandidate(baseline, local, metadata, raw, geometry);

test("private candidate changes only the Measles pair and catalog, without changing national rows", () => {
  const { files, summary, localOnly } = build();
  assert.equal(localOnly, true);
  assert.equal(summary.baselineResources, 110);
  assert.equal(summary.candidateResources, 110);
  assert.equal(summary.existingUnchangedPayloads, 107);
  assert.equal(summary.unchangedNationalRows, 135);
  assert.deepEqual(Object.keys(files), Object.keys(baseline.files));
  for (const path of Object.keys(files)) {
    if (![mapPath, detailsPath, catalogPath].includes(path))
      assert.deepEqual(files[path], baseline.files[path], path);
  }
  assert.equal(files[mapPath].localOnly, true);
  assert.equal(files[detailsPath].localOnly, true);
  assert.deepEqual(
    files[mapPath].observations,
    baseline.files[mapPath].observations,
  );
  assert.deepEqual(files[mapPath].period, baseline.files[mapPath].period);
  assert.deepEqual(files[mapPath].coverage, baseline.files[mapPath].coverage);
  for (const [id, detail] of Object.entries(
    baseline.files[detailsPath].observations,
  ))
    assert.deepEqual(files[detailsPath].observations[id], detail);
  const usa = new Map(files[mapPath].observations).get("USA");
  assert.equal(usa.value, 700);
  assert.equal(usa.metricId, "measles_provisional_reported_cases");
});

test("regional records and details retain exact count, date, geography and NY split", () => {
  const { files, summary } = build();
  const regional = new Map(files[mapPath].regionalObservations);
  assert.equal(regional.size, 52);
  assert.equal(summary.mappedReports, 50);
  assert.equal(summary.mappedZeros, 1);
  assert.equal(summary.unmappedReports, 2);
  assert.equal(regional.has("USA"), false);
  assert.equal(regional.has("US-NY"), false);
  assert.equal(regional.has("CA-ON"), false);
  assert.equal(regional.has("MX-SON"), false);
  assert.equal(regional.get("US-TX").value, 0);
  assert.equal(regional.get("US-TX").status, "reported");
  assert.equal(regional.get("US-TX").areaId, "US-TX");
  for (const id of ["cdc-measles:ny-excluding-nyc", "cdc-measles:nyc"]) {
    assert.equal(regional.get(id).areaId, null);
    assert.equal(regional.get(id).value, 3);
  }
  for (const row of regional.values()) {
    const detail = files[detailsPath].observations[row.detailId];
    assert.equal(row.metricId, metricId);
    assert.equal(row.period.aggregation, "year_to_date");
    assert.equal(row.period.end, "2026-12-17");
    assert.equal(row.value, Number(detail.sourceDetails.cases_calendar_year));
    assert.equal(detail.provenance.valueOrigin, "source_reported");
    assert.deepEqual(row.period, detail.period);
  }
  assert.equal(
    files[detailsPath].sourceProfiles[pinned.source.id].reuseReview
      .publicRedistributionCleared,
    false,
  );
  assert.equal(files[mapPath].regionalCoverage.USA.metricId, metricId);
});

test("candidate catalog advertises both metrics and retains normal resource paths", () => {
  const { files } = build();
  const previous = baseline.files[catalogPath].diseases;
  const next = files[catalogPath].diseases;
  const national = previous.find(({ id }) => id === "measles");
  const regional = next.find(({ id }) => id === "measles");
  assert.deepEqual(
    regional.metrics.map(({ id }) => id),
    [metricId, "measles_provisional_reported_cases"],
  );
  assert.deepEqual(regional.resources, national.resources);
  assert.deepEqual(
    next.filter(({ id }) => id !== "measles"),
    previous.filter(({ id }) => id !== "measles"),
  );
  const published = buildSnapshots();
  assert.deepEqual(
    published.files[catalogPath],
    read("src/data/maps/disease-catalog.json"),
  );
  assert.deepEqual(
    published.files[mapPath],
    read("src/data/maps/measles.json"),
  );
  assert.deepEqual(
    published.files[detailsPath],
    read("src/data/maps/measles-details.json"),
  );
  assert.equal(published.files[mapPath].localOnly, false);
});

test("rejects prepared count, source detail, geography, scope or diagnostics tampering", () => {
  for (const mutate of [
    ({ local }) => {
      local.bundle.observations[0].value += 1;
    },
    ({ local }) => {
      local.bundle.observations[0].sourceDetails.cases_2026 = "999";
    },
    ({ local }) => {
      local.bundle.locations[1].externalCodes.subdivision = "US-NY";
    },
    ({ local }) => {
      local.localOnly = false;
    },
    ({ local }) => {
      local.diagnostics.mappedReports += 1;
    },
    ({ raw }) => {
      raw.data.find((r) => r.year === "2026").cases_calendar_year = "999";
    },
  ]) {
    const input = fixture();
    mutate(input);
    assert.throws(() => build(input));
  }
});

test("shared catalog validator rejects a regional map/detail count mismatch", () => {
  const input = fixture();
  const { files } = build(input);
  files[mapPath].regionalObservations[0][1].value += 1;
  assert.throws(
    () =>
      buildDiseaseCatalog(files, files[catalogPath].diseases, [
        ...baseline.bundles,
        input.local.bundle,
      ]),
    /map\/detail mismatch/,
  );
});
