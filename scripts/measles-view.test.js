import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMeaslesView,
  measlesMapData,
} from "../src/lib/views/measlesView.js";
import { selectDiseaseView } from "../src/lib/views/diseaseView.js";
import {
  COUNTRY_OVERVIEW,
  REGION_ZOOM_SCALE,
  globeAreasFor,
  focusScaleForGeography,
} from "../src/lib/globeAreas.js";
import { NO_DATA_COLOR } from "../src/lib/influenza.js";
import { loadPrivateMeasles } from "../src/lib/privateMeaslesSource.js";
import { mapDataSource } from "../src/lib/mapDataSource.js";
import { searchDiseases } from "../src/lib/diseaseCatalogData.js";
import { diseases } from "../src/lib/surveillance/catalog.js";

// Synthetic UI fixtures only; do not use these counts as actual surveillance.
const period = { start: "2026-08-01", end: "2026-08-31", granularity: "month" };
const row = (code, value, status = "reported") => ({
  countryCode: code,
  value,
  status,
  period,
  sourceId: "fixture",
  detailId: `country:${code}`,
  observedLocationLevel: "country",
});
const snapshot = {
  localOnly: true,
  period,
  observations: [
    ["USA", row("USA", 30)],
    ["FRA", row("FRA", 0)],
    ["CAN", row("CAN", null, "missing")],
  ],
  sourceProfiles: {
    fixture: { sourceDataAsOf: "2026-12-08", retrievedOn: "2026-12-23" },
  },
};
const area = (id, name, properties = {}) => ({
  id,
  properties: { name, ...properties },
});
const usa = area("840", "United States");
const france = area("250", "France");
const canada = area("124", "Canada");
const mexico = area("484", "Mexico");
const texas = area("US-TX", "Texas", { adm0_a3: "USA", iso_3166_2: "US-TX" });
const idle = { status: "idle", data: null };
const view = (
  selectedRegion,
  details = idle,
  data = measlesMapData(snapshot),
) => buildMeaslesView({ data, details, selectedRegion });

test("count view preserves positive reports, literal zero, blank and absent observations", () => {
  assert.equal(view(usa).selection.formattedValue, "30 cases");
  assert.equal(view(france).selection.formattedValue, "0 cases");
  assert.match(
    view(france).selection.explanation,
    /does not establish absence/,
  );
  assert.notEqual(view(france).globe.getAreaColor(france), NO_DATA_COLOR);
  for (const location of [canada, mexico]) {
    assert.equal(view(location).selection.formattedValue, "No data");
    assert.equal(view(location).globe.getAreaColor(location), NO_DATA_COLOR);
  }
  assert.match(
    view(usa).selection.explanation,
    /provisional national report, month of onset/,
  );
  assert.match(
    view(usa).legend.reportingNote,
    /Private preview.*Aug.*2026.*month of onset/,
  );
  assert.equal(view(usa).metric.id, "measles_provisional_reported_cases");
});

test("subdivisions never inherit national values; country search retains the national row", () => {
  assert.equal(view(texas).getObservation(texas), undefined);
  assert.equal(view(texas).selection.formattedValue, "No data");
  assert.equal(view(texas).globe.getAreaColor(texas), NO_DATA_COLOR);
  assert.match(view(texas).selection.explanation, /No subnational/);
  assert.equal(view(usa).getObservation(usa).value, 30);
});

test("national overview draws actual national geometry; close zoom uses regions without assigning national counts", () => {
  const { globe } = view(usa);
  assert.equal(globe.geographyMode, COUNTRY_OVERVIEW);
  const overview = globeAreasFor(globe.geographyMode, 390);
  const regional = globeAreasFor(globe.geographyMode, REGION_ZOOM_SCALE);
  for (const id of ["840", "124", "484"]) {
    assert.ok(overview.countries.some((area) => String(area.id) === id));
    assert.ok(!regional.countries.some((area) => String(area.id) === id));
  }
  assert.equal(overview.regions.length, 0);
  const nationalUSA = overview.countries.find(
    (area) => String(area.id) === "840",
  );
  assert.equal(globe.getAreaColor(nationalUSA), globe.getAreaColor(usa));
  assert.notEqual(globe.getAreaColor(nationalUSA), NO_DATA_COLOR);
  assert.match(
    globe.getAreaDescription(nationalUSA),
    /30 cases.*national report/,
  );
  const regionalTexas = regional.regions.find((area) => area.id === "US-TX");
  assert.ok(regionalTexas);
  assert.equal(globe.getAreaColor(regionalTexas), NO_DATA_COLOR);
  assert.match(globe.getAreaDescription(regionalTexas), /No data/);
  assert.equal(globeAreasFor(undefined, 390), regional);
  assert.equal(globeAreasFor(undefined, 1200), regional);
  assert.equal(
    focusScaleForGeography(nationalUSA, 1400, globe.geographyMode),
    REGION_ZOOM_SCALE - 1,
  );
  assert.equal(
    focusScaleForGeography(regionalTexas, 500, globe.geographyMode),
    REGION_ZOOM_SCALE,
  );
  assert.equal(focusScaleForGeography(nationalUSA, 1400, undefined), 1400);
});

test("deferred details resolve original row; detail failure does not erase ready map", () => {
  const detail = { ...row("USA", 30), sourceDetails: { synthetic: true } };
  const ready = view(usa, {
    status: "ready",
    data: { observations: { "country:USA": detail } },
  });
  assert.equal(ready.details.loadState.loading, false);
  assert.equal(ready.details.observation, detail);
  assert.equal(view(usa).details.observation, undefined);
  assert.equal(view(usa).details.loadState.loading, true);
  const error = new Error("offline");
  const retry = () => {};
  const failed = view(usa, { status: "error", error, retry });
  assert.equal(failed.ready, true);
  assert.equal(failed.selection.value, 30);
  assert.equal(failed.details.loadState.error, error);
  assert.equal(failed.details.loadState.retry, retry);
  const mapFailed = view(usa, idle, { ...measlesMapData(null), error, retry });
  assert.equal(mapFailed.selection.formattedValue, "Unavailable");
  assert.equal(mapFailed.details.loadState.retry, retry);
});

test("Measles uses stable discovery identity, not a hard-coded selector", () => {
  assert.deepEqual(
    searchDiseases(Object.values(diseases), "rubeola").map((d) => d.id),
    ["measles"],
  );
  const views = [{ id: "influenza" }, { id: "dengue" }, view(usa)];
  assert.equal(selectDiseaseView("measles", views), views[2]);
  assert.equal(selectDiseaseView("influenza", views), views[0]);
  assert.equal(selectDiseaseView("dengue", views), views[1]);
  assert.equal(measlesMapData(snapshot, false).observations.size, 0);
});

test("private resource transport is opt-in and allows exactly the three candidate paths", async () => {
  assert.equal(
    mapDataSource({ mode: "measles-local", production: false }),
    "private-measles",
  );
  assert.equal(
    mapDataSource({ mode: "measles-local", production: true }),
    "static",
  );
  assert.equal(mapDataSource({ mode: "database" }), "local-api");
  for (const path of [
    "disease-catalog.json",
    "measles.json",
    "measles-details.json",
  ]) {
    await loadPrivateMeasles(path, (url, options) => {
      assert.equal(url, "/_local-measles/" + path);
      assert.equal(options.cache, "no-store");
      return Response.json({});
    });
  }
  for (const path of ["LOCAL-ONLY.json", "../measles.json", "influenza.json"]) {
    await assert.rejects(
      loadPrivateMeasles(path, () => assert.fail("Unexpected fetch")),
      /Invalid private candidate path/,
    );
  }
  await assert.rejects(
    loadPrivateMeasles(
      "measles.json",
      () => new Response(null, { status: 503 }),
    ),
    /HTTP 503/,
  );
});
