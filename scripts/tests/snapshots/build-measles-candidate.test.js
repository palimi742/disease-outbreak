import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildBaselineSnapshots } from "../../snapshots/build-snapshots.js";
import { buildMeaslesCandidate } from "../../snapshots/build-measles-candidate.js";
import {
  adaptWhoMeasles,
  selectWhoMeaslesPreview,
  WHO_MEASLES_HEADERS,
} from "../../../src/lib/surveillance/whoMeasles.js";
import {
  findPublishedResource,
  publishedSnapshotPaths,
} from "../../../src/lib/surveillance/publishedResources.js";
import {
  DISEASE_CATALOG_PATH,
  buildDiseaseCatalog,
} from "../../snapshots/build-disease-catalog.js";

const baseline = buildBaselineSnapshots();
const pinned = JSON.parse(
  fs.readFileSync(
    new URL("../../../data/raw/who/measles/provenance.json", import.meta.url),
  ),
);
const codes = new Set(["USA", "CAN", "MEX", "GBR"]);
const mappedCodes = new Set(["USA", "CAN"]);
const row = (region, code, year, month, value) => [
  region,
  code,
  code,
  year,
  month,
  "0",
  value,
  value === null ? null : "0",
  value === null ? null : "0",
  value,
  null,
  null,
  null,
  null,
  null,
];
function fixture() {
  const cells = [
    row("AMR", "USA", "2026", "08", "27"),
    row("AMR", "CAN", "2026", "08", "0"),
    row("AMR", "MEX", "2026", "08", null),
    row("EUR", "GBR", "2026", "07", "8"),
    row("AMR", "USA", "2025", "08", "10"),
    row("AMR", "USA", "2026", "12", "1"),
  ];
  const raw = {
    headers: [...WHO_MEASLES_HEADERS],
    rows: cells.map((r, i) => ({ rowNumber: i + 2, cells: r })),
  };
  const metadata = { ...pinned, recordCount: raw.rows.length };
  const archivedBundle = adaptWhoMeasles(raw, metadata, codes);
  const preview = selectWhoMeaslesPreview(
    archivedBundle,
    metadata,
    mappedCodes,
  );
  return {
    metadata,
    local: { localOnly: true, metadata, archivedBundle, preview },
  };
}

test("private candidate adds exactly one map/detail pair and preserves every non-catalog baseline resource", () => {
  const { local, metadata } = fixture();
  const candidate = buildMeaslesCandidate(
    baseline,
    local,
    metadata,
    mappedCodes,
  );
  assert.equal(candidate.localOnly, true);
  assert.equal(candidate.summary.baselineResources, 108);
  assert.equal(candidate.summary.candidateResources, 110);
  assert.equal(candidate.summary.existingUnchangedPayloads, 107);
  const catalog = candidate.files[DISEASE_CATALOG_PATH];
  assert.deepEqual(
    catalog.diseases.map((d) => d.id),
    ["dengue", "influenza", "measles"],
  );
  assert.deepEqual(
    catalog.diseases.filter((d) => d.id !== "measles"),
    baseline.files[DISEASE_CATALOG_PATH].diseases,
  );
  for (const [path, payload] of Object.entries(baseline.files))
    if (path !== DISEASE_CATALOG_PATH)
      assert.deepEqual(candidate.files[path], payload);
  assert.equal(publishedSnapshotPaths(catalog, candidate.files).length, 110);
  assert.equal(
    findPublishedResource(baseline.files[DISEASE_CATALOG_PATH], "measles.json"),
    null,
  );
  assert.deepEqual(findPublishedResource(catalog, "measles.json"), {
    path: "measles.json",
  });
  assert.equal(Object.hasOwn(baseline.files, "measles.json"), false);
});

test("synthetic selected rows preserve published zero, blank, exact period and raw details; absent countries are not backfilled", () => {
  const { local, metadata } = fixture();
  const { files } = buildMeaslesCandidate(
    baseline,
    local,
    metadata,
    mappedCodes,
  );
  const map = files["measles.json"];
  const rows = new Map(map.observations);
  assert.equal(map.localOnly, true);
  assert.equal(rows.size, 3);
  assert.equal(rows.get("USA").value, 27);
  assert.equal(rows.get("CAN").value, 0);
  assert.equal(rows.get("CAN").status, "reported");
  assert.equal(rows.get("MEX").value, null);
  assert.equal(rows.get("MEX").status, "missing");
  assert.equal(rows.has("GBR"), false);
  assert.equal(map.coverage.regionalCoverage, false);
  const details = files["measles-details.json"].observations;
  for (const [code, value] of rows) {
    assert.equal(value.period.start, "2026-08-01");
    assert.equal(value.period.end, "2026-08-31");
    assert.equal(value.observedLocationLevel, "country");
    const detail = details[value.detailId];
    const original = local.archivedBundle.observations.find(
      (r) => r.id === detail.id,
    );
    assert.equal(detail.sourceDetails.ISO3, code);
    assert.deepEqual(detail.sourceDetails, original.sourceDetails);
    assert.deepEqual(detail.provenance, original.provenance);
    assert.equal(detail.value, value.value);
  }
  assert.equal(Object.hasOwn(rows.get("USA"), "sourceDetails"), false);
});

test("private provenance/selection and original count tampering fail closed", () => {
  for (const mutate of [
    (local) => {
      local.localOnly = false;
    },
    (local) => {
      local.archivedBundle.datasets[0].localOnly = false;
    },
    (local) => {
      local.preview.selectedObservationIds.pop();
    },
    (local) => {
      local.archivedBundle.observations[0].value = 28;
    },
    (local) => {
      local.archivedBundle.runs[0].artifactHash = "0".repeat(64);
    },
  ]) {
    const { local, metadata } = fixture();
    mutate(local);
    assert.throws(() =>
      buildMeaslesCandidate(baseline, local, metadata, mappedCodes),
    );
  }
});

test("existing catalog validator rejects candidate map/detail value drift", () => {
  const { local, metadata } = fixture();
  const candidate = buildMeaslesCandidate(
    baseline,
    local,
    metadata,
    mappedCodes,
  );
  const publications = candidate.files[DISEASE_CATALOG_PATH].diseases.map(
    ({ id, resources }) => ({ id, resources }),
  );
  candidate.files["measles.json"].observations[0][1].value = 100;
  assert.throws(
    () =>
      buildDiseaseCatalog(candidate.files, publications, [
        ...baseline.bundles,
        local.archivedBundle,
      ]),
    /map\/detail mismatch/,
  );
});
