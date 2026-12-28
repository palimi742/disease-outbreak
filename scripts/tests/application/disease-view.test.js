import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  influenzaMapData,
  dengueMapData,
} from "../../../src/lib/mapSnapshots.js";
import { NO_DATA_COLOR } from "../../../src/lib/influenza.js";
import { buildInfluenzaView } from "../../../src/lib/views/influenzaView.js";
import { buildDengueView } from "../../../src/lib/views/dengueView.js";
import {
  emptyGlobe,
  selectDiseaseView,
} from "../../../src/lib/views/diseaseView.js";

const readMap = (name) =>
  JSON.parse(
    fs.readFileSync(
      new URL(`../../../src/data/maps/${name}.json`, import.meta.url),
    ),
  );
const area = (id, name, country) => ({
  id,
  properties: { name, ...(country ? { adm0_a3: country } : {}) },
});
const texas = area("US-TX", "Texas", "USA");
const tennessee = area("US-TN", "Tennessee", "USA");
const ontario = area("CA-ON", "Ontario", "CAN");
const sonora = area("MX-SON", "Sonora", "MEX");
const virginIslands = area("850", "Virgin Islands");
const unknown = area("unknown", "Unknown");
const idle = { status: "idle", data: null, error: null };
const fluData = influenzaMapData(readMap("influenza"));
const dengueData = dengueMapData(readMap("dengue"));
function mexicoData(periodEnd, patientSetting = "outpatient") {
  const rows = readMap(`mexico/${periodEnd}`);
  const observations = new Map(
    rows
      .filter((row) => row.patientSetting === patientSetting)
      .map((row) => [row.areaId, row]),
  );
  return {
    ready: true,
    observations,
    periodEnd,
    patientSetting,
    source: readMap("mexico-catalog").source,
    selectedObservation: observations.get(sonora.id),
    breakdown: rows.filter(
      (row) => row.areaId === sonora.id && row.patientSetting !== "pooled",
    ),
  };
}
const flu = (selectedRegion, options = {}) =>
  buildInfluenzaView({
    data: fluData,
    mexico: mexicoData("2026-12-05"),
    selectedRegion,
    details: idle,
    mexicoDetails: idle,
    ...options,
  });
const dengue = (selectedRegion, options = {}) =>
  buildDengueView({
    dengue: dengueData,
    selectedRegion,
    details: idle,
    ...options,
  });

test("select views by stable ID; unknown and unselected diseases stay neutral", () => {
  const views = [flu(texas), dengue(texas)];
  assert.equal(selectDiseaseView("influenza", views), views[0]);
  assert.equal(selectDiseaseView("dengue", views), views[1]);
  for (const id of [undefined, null, "measles", "constructor", "flu"])
    assert.equal(selectDiseaseView(id, views), null);
  assert.equal(emptyGlobe.getAreaColor(texas), NO_DATA_COLOR);
  assert.equal(emptyGlobe.getAreaDescription(texas), "Texas");
  for (const view of views) {
    assert.ok(view.ready);
    assert.ok(view.metric.definition);
    assert.ok(view.metric.unit);
    assert.equal(typeof view.legend.metricColor, "function");
    assert.ok(view.metric.scale.length === 2);
    assert.equal(typeof view.getObservation, "function");
    assert.equal(typeof view.globe.getAreaDescription, "function");
    assert.ok(view.details.loadState.loading);
  }
});

test("influenza adapter preserves regional observations, national fallback and missing data", () => {
  const view = flu(texas, {
    details: { status: "ready", data: readMap("influenza-details") },
  });
  assert.equal(view.metric.id, "influenza_test_positivity");
  assert.equal(view.selection.formattedValue, "30.29%");
  assert.equal(view.getObservation(texas).areaId, "US-TX");
  assert.match(
    view.globe.getAreaDescription(texas),
    /CDC clinical laboratories/,
  );
  assert.equal(view.globe.getAreaColor(texas), view.legend.metricColor(30.29));
  assert.equal(view.details.selectedObservation.areaId, "US-TX");
  assert.equal(view.details.isRegionalData, true);
  assert.equal(view.details.nationalFallback, false);
  assert.equal(view.details.mexicoReport, null);
  assert.equal(view.details.loadState.loading, false);
  const fallback = flu(tennessee);
  assert.equal(fallback.selection.formattedValue, "58.02%");
  assert.equal(fallback.details.isRegionalData, false);
  assert.equal(fallback.details.nationalFallback, true);
  assert.match(fallback.selection.explanation, /using national data/);
  assert.match(
    fallback.globe.getAreaDescription(tennessee),
    /national fallback/,
  );
  assert.equal(flu(unknown).selection.formattedValue, "No data");
  assert.equal(view.globe.getAreaColor(unknown), NO_DATA_COLOR);
});

test("dengue adapter preserves case counts, explicit zero, regional gaps and detail hydration", () => {
  const detail = readMap("dengue-details");
  const view = dengue(texas, { details: { status: "ready", data: detail } });
  assert.equal(view.metric.unit, "cases");
  assert.equal(view.selection.formattedValue, "49 cases");
  assert.match(view.selection.explanation, /Texas residents/);
  assert.match(view.selection.status, /Provisional/);
  assert.deepEqual(
    view.details.dengueObservation,
    detail.observations["US-TX"],
  );
  assert.deepEqual(view.details.dengue.sourceProfiles, detail.sourceProfiles);
  assert.equal(view.details.loadState.loading, false);
  assert.match(view.legend.reportingNote, /Reporting periods vary/);
  const zero = dengue(virginIslands);
  assert.equal(zero.selection.formattedValue, "0 cases");
  assert.notEqual(zero.globe.getAreaColor(virginIslands), NO_DATA_COLOR);
  const unavailable = dengue(ontario);
  assert.equal(unavailable.selection.formattedValue, "No data");
  assert.match(
    unavailable.selection.explanation,
    /No verified 2026 province-level/,
  );
  assert.match(unavailable.selection.status, /not zero/);
  assert.equal(unavailable.globe.getAreaColor(ontario), NO_DATA_COLOR);
  const national = dengue(sonora);
  assert.equal(national.selection.formattedValue, "3,649 cases");
  assert.match(
    national.selection.explanation,
    /National observation, not state/,
  );
});

test("Mexico report has independent weeks and settings without replacing worldwide positivity", () => {
  const current = flu(sonora, {
    details: { status: "ready", data: readMap("influenza-details") },
    mexicoDetails: {
      status: "ready",
      data: readMap("mexico-details/2026-12-05"),
    },
  });
  assert.equal(current.metric.id, "influenza_test_positivity");
  assert.equal(current.selection.formattedValue, "16.64%");
  assert.match(current.selection.explanation, /national data for Mexico/);
  assert.equal(current.legend.title, "Influenza — test positivity");
  assert.equal(
    current.globe.getAreaColor(texas),
    flu(texas).globe.getAreaColor(texas),
  );
  assert.equal(
    current.globe.getAreaColor(sonora),
    current.legend.metricColor(current.selection.value),
  );
  const report = current.details.mexicoReport;
  assert.equal(report.loadState.loading, false);
  assert.equal(report.data.selectedObservation.areaId, sonora.id);
  assert.equal(report.data.selectedObservation.value, 50);
  assert.equal(report.data.breakdown.length, 2);
  const previous = flu(sonora, {
    mexico: mexicoData("2026-11-28"),
    mexicoDetails: {
      status: "ready",
      data: readMap("mexico-details/2026-11-28"),
    },
  });
  assert.equal(
    previous.details.mexicoReport.data.selectedObservation.value.toFixed(2),
    "58.82",
  );
  assert.equal(
    previous.selection.formattedValue,
    current.selection.formattedValue,
  );
  const hospitalized = flu(sonora, {
    mexico: mexicoData("2026-12-05", "hospitalized"),
    mexicoDetails: {
      status: "ready",
      data: readMap("mexico-details/2026-12-05"),
    },
  });
  assert.equal(
    hospitalized.details.mexicoReport.data.selectedObservation.patientSetting,
    "hospitalized",
  );
  assert.equal(
    hospitalized.selection.formattedValue,
    current.selection.formattedValue,
  );
  assert.equal(flu(area("MEX", "Mexico")).details.mexicoReport, null);
  assert.equal(flu(sonora, { mexico: null }).details.mexicoReport, null);
});

test("Mexico report failure does not block main details or change the map", () => {
  const error = new Error("Mexico details unavailable");
  const retry = () => {};
  const view = flu(sonora, {
    details: { status: "ready", data: readMap("influenza-details") },
    mexicoDetails: { status: "error", error, retry },
  });
  assert.equal(view.selection.formattedValue, "16.64%");
  assert.equal(view.details.loadState.loading, false);
  assert.equal(view.details.mexicoReport.loadState.error, error);
  assert.equal(view.details.mexicoReport.loadState.retry, retry);
});

test("shared load state keeps map errors separate from detail errors and retries the correct resource", () => {
  const mapError = new Error("map failed");
  const detailError = new Error("details failed");
  const mapRetry = () => {};
  const detailRetry = () => {};
  const loading = dengue(texas, { dengue: dengueMapData(null) });
  assert.equal(loading.selection.formattedValue, "Loading…");
  assert.match(loading.selection.status, /Loading dengue data/);
  const failed = flu(texas, {
    data: { ...influenzaMapData(null), error: mapError, retry: mapRetry },
    details: { status: "error", error: detailError, retry: detailRetry },
  });
  assert.equal(failed.selection.formattedValue, "Unavailable");
  assert.equal(failed.details.loadState.error, mapError);
  assert.equal(failed.details.loadState.retry, mapRetry);
  const failedDetails = dengue(texas, {
    details: { status: "error", error: detailError, retry: detailRetry },
  });
  assert.equal(failedDetails.selection.formattedValue, "49 cases");
  assert.equal(failedDetails.details.loadState.error, detailError);
  assert.equal(failedDetails.details.loadState.retry, detailRetry);
});
