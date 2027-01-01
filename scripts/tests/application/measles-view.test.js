import test from "node:test";
import assert from "node:assert/strict";
import { geoOrthographic } from "d3";
import { privateMeaslesPreview } from "../../../backend/private-measles.js";
import {
  buildMeaslesView,
  measlesMapData,
  measlesRegionalScope,
} from "../../../src/lib/views/measlesView.js";
import { selectDiseaseView } from "../../../src/lib/views/diseaseView.js";
import {
  COUNTRY_OVERVIEW,
  US_REGIONAL_OVERVIEW,
  REGION_ZOOM_SCALE,
  globeAreasFor,
  focusScaleForGeography,
} from "../../../src/lib/globeAreas.js";
import { NO_DATA_COLOR } from "../../../src/lib/influenza.js";
import { loadPrivateMeasles } from "../../../src/lib/privateMeaslesSource.js";
import { mapDataSource } from "../../../src/lib/mapDataSource.js";
import { searchDiseases } from "../../../src/lib/diseaseCatalogData.js";
import { diseases } from "../../../src/lib/surveillance/catalog.js";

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
const guatemala = area("320", "Guatemala");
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

test("national color caps never change the exact source count", () => {
  const data = measlesMapData({
    ...snapshot,
    observations: [["USA", row("USA", 4324)]],
  });
  const result = view(usa, idle, data);
  assert.equal(result.selection.formattedValue, "4,324 cases");
  assert.deepEqual(result.legend.scale, [0, 5000]);
  assert.equal(result.legend.maxSuffix, "+");
  assert.equal(result.globe.getAreaColor(usa), result.legend.metricColor(4324));
  assert.notEqual(
    result.legend.metricColor(4324),
    result.legend.metricColor(1000),
  );
  assert.equal(
    result.legend.metricColor(5000),
    result.legend.metricColor(6000),
  );
  assert.notEqual(result.legend.metricColor(30), result.legend.metricColor(0));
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

// Synthetic regional fixture: these values are not CDC surveillance records.
const cdcMetric = "measles_cdc_confirmed_resident_cases";
const cdcPeriod = {
  start: "2026-01-04",
  end: "2026-12-17",
  aggregation: "year_to_date",
  year: 2026,
};
const cdcRow = (id, value, areaId = id) => ({
  id,
  countryCode: "USA",
  areaId,
  observedLocationId: id,
  observedLocationLevel: "subnational",
  locationName: id,
  metricId: cdcMetric,
  period: cdcPeriod,
  sourceId: "cdc-fixture",
  detailId: `regional:${id}`,
  value,
  status: "reported",
});
const regionalSnapshot = {
  ...snapshot,
  observations: [
    ...snapshot.observations.filter(([id]) => id !== "CAN"),
    ["CAN", row("CAN", 4)],
    ["GTM", row("GTM", 1342)],
  ],
  regionalCoverage: {
    USA: {
      metricId: cdcMetric,
      period: cdcPeriod,
      sourceId: "cdc-fixture",
      mappedReports: 2,
      mappedZeros: 1,
    },
  },
  regionalObservations: [
    ["US-TX", cdcRow("US-TX", 192)],
    ["US-AR", cdcRow("US-AR", 0)],
    [
      "cdc-measles:ny-excluding-nyc",
      cdcRow("cdc-measles:ny-excluding-nyc", 11, null),
    ],
    ["cdc-measles:nyc", cdcRow("cdc-measles:nyc", 5, null)],
    // Even if a malformed snapshot claims the NY polygon, don't color it.
    ["US-NY", cdcRow("US-NY", 11)],
  ],
  sourceProfiles: {
    ...snapshot.sourceProfiles,
    "cdc-fixture": { sourceDataAsOf: "2026-12-17", retrievedOn: "2026-12-24" },
  },
};
const regionalView = (selectedRegion, regionalScope, details = idle) =>
  buildMeaslesView({
    data: measlesMapData(regionalSnapshot),
    details,
    selectedRegion,
    regionalScope,
  });
const arkansas = area("US-AR", "Arkansas", { adm0_a3: "USA" });
const ny = area("US-NY", "New York", { adm0_a3: "USA" });
const ontario = area("CA-ON", "Ontario", { adm0_a3: "CAN" });

test("regional viewport scope follows visible US land and restores national view elsewhere", () => {
  const scope = (scale, rotation) =>
    measlesRegionalScope(
      geoOrthographic().scale(scale).translate([425, 425]).rotate(rotation),
      850,
      850,
    );
  assert.equal(scope(390, [100, -30, 0]), null);
  assert.equal(scope(850, [100, -30, 0]), "USA");
  assert.equal(scope(2500, [99, -31, 0]), "USA");
  assert.equal(scope(2500, [0, -48, 0]), null);
  assert.equal(scope(2500, [-140, -35, 0]), null);
});

test("regional zoom preserves national colors with a distinct CDC scale and legend", () => {
  const overview = regionalView(usa, null);
  assert.equal(overview.selection.value, 30);
  assert.deepEqual(overview.legend.scale, [0, 5000]);
  assert.notEqual(overview.globe.getAreaColor(usa), NO_DATA_COLOR);
  assert.equal(overview.globe.getAreaColor(texas), NO_DATA_COLOR);
  const close = regionalView(texas, "USA");
  assert.deepEqual(close.legend.scale, [0, 5000]);
  assert.equal(overview.legend.secondary, undefined);
  assert.deepEqual(close.legend.secondary.scale, [0, 3000]);
  assert.match(
    close.legend.secondary.reportingNote,
    /2026 year-to-date through 2026-12-17/,
  );
  assert.equal(close.selection.formattedValue, "192 cases");
  assert.match(close.selection.explanation, /CDC confirmed US-resident/);
  assert.match(close.selection.status, /CDC.*2026-12-17/);
  assert.equal(
    close.globe.getAreaColor(texas),
    close.legend.secondary.metricColor(192),
  );
  assert.equal(
    close.globe.getAreaColor(arkansas),
    close.legend.secondary.metricColor(0),
  );
  for (const [location, value] of [
    [usa, 30],
    [france, 0],
    [canada, 4],
    [guatemala, 1342],
  ]) {
    assert.equal(
      close.globe.getAreaColor(location),
      overview.globe.getAreaColor(location),
    );
    assert.equal(
      close.globe.getAreaColor(location),
      close.legend.metricColor(value),
    );
    assert.notEqual(close.globe.getAreaColor(location), NO_DATA_COLOR);
  }
  for (const a of [ny, ontario, mexico])
    assert.equal(close.globe.getAreaColor(a), NO_DATA_COLOR);
  assert.notEqual(
    close.legend.metricColor(0),
    close.legend.secondary.metricColor(0),
  );
  assert.notEqual(
    close.legend.metricColor(192),
    close.legend.secondary.metricColor(192),
  );
  assert.match(
    close.globe.getAreaDescription(guatemala),
    /1,342 cases.*WHO provisional national/,
  );
  assert.match(
    close.globe.getAreaDescription(arkansas),
    /0 cases.*year-to-date/,
  );
  // Explicit viewport scope from Globe is used while the parent legend updates.
  assert.equal(
    overview.globe.getAreaColor(texas, "USA"),
    close.legend.secondary.metricColor(192),
  );
  assert.equal(close.globe.getAreaColor(texas, null), NO_DATA_COLOR);
  assert.equal(regionalView(usa, "USA").selection.value, 30);
  assert.match(
    regionalView(usa, "USA").selection.explanation,
    /WHO provisional national/,
  );
  assert.match(
    regionalView(texas, null).selection.explanation,
    /CDC confirmed/,
  );
  assert.equal(view(texas).globe.getRegionalScope, undefined);
});

test("regional preview splits only the US or explicitly selected unsupported subdivisions", () => {
  const { globe } = regionalView(texas, "USA");
  const mode = globe.geographyMode;
  assert.equal(mode, US_REGIONAL_OVERVIEW);
  const close = globeAreasFor(mode, REGION_ZOOM_SCALE, texas);
  assert.ok(close.regions.some((area) => area.id === texas.id));
  assert.ok(close.regions.every((area) => area.properties.adm0_a3 === "USA"));
  assert.ok(!close.countries.some((area) => String(area.id) === "840"));
  for (const id of ["124", "484", "320"])
    assert.ok(close.countries.some((area) => String(area.id) === id));
  const selectedOntario = globeAreasFor(mode, 2000, ontario);
  assert.ok(selectedOntario.regions.some((area) => area.id === ontario.id));
  assert.ok(
    !selectedOntario.countries.some((area) => String(area.id) === "124"),
  );
  assert.equal(globe.getAreaColor(ontario), NO_DATA_COLOR);
  assert.ok(
    globeAreasFor(mode, 2000, canada).countries.some(
      (area) => String(area.id) === "124",
    ),
  );
  assert.equal(globeAreasFor(mode, 390, texas).regions.length, 0);
  assert.equal(focusScaleForGeography(usa, 1400, mode), REGION_ZOOM_SCALE - 1);
  assert.equal(focusScaleForGeography(canada, 1400, mode), 1400);
  assert.equal(focusScaleForGeography(ontario, 500, mode), REGION_ZOOM_SCALE);
});

test("partial NY counts stay unmapped but are retained separately in deferred details", () => {
  const observations = Object.fromEntries(
    regionalSnapshot.regionalObservations.map(([, row]) => [row.detailId, row]),
  );
  const details = { status: "ready", data: { observations } };
  const nyView = regionalView(ny, "USA", details);
  assert.equal(nyView.selection.formattedValue, "No data");
  assert.match(nyView.selection.explanation, /separately/);
  assert.equal(nyView.details.observation, undefined);
  assert.deepEqual(
    nyView.details.unmappedNewYorkDetails.map((row) => row.value),
    [11, 5],
  );
  assert.equal(
    regionalView(texas, "USA", details).details.observation,
    observations["regional:US-TX"],
  );
  assert.equal(
    regionalView(ontario, "USA", details).selection.formattedValue,
    "No data",
  );
  assert.equal(
    measlesMapData(regionalSnapshot, false).regionalObservations.size,
    0,
  );
  assert.throws(
    () => privateMeaslesPreview("invalid", "../cdc"),
    /Invalid private Measles candidate source/,
  );
  assert.throws(
    () => privateMeaslesPreview("invalid", "cdc"),
    /MEASLES_CANDIDATE_ID/,
  );
});

test("Canadian regional coverage uses its own geometry, metric and simultaneous legends without changing national or CDC values", () => {
  const phacMetric = "measles_phac_confirmed_probable_cases";
  const phacPeriod = { ...cdcPeriod, end: "2026-12-12" };
  const phacRow = (id, value) => ({
    ...cdcRow(id, value),
    countryCode: "CAN",
    metricId: phacMetric,
    period: phacPeriod,
    sourceId: "phac-fixture",
  });
  const yukon = area("CA-YT", "Yukon", { adm0_a3: "CAN" });
  const candidate = {
    ...regionalSnapshot,
    regionalCoverage: {
      ...regionalSnapshot.regionalCoverage,
      CAN: {
        metricId: phacMetric,
        period: phacPeriod,
        sourceId: "phac-fixture",
        mappedReports: 2,
        mappedZeros: 1,
      },
    },
    regionalObservations: [
      ...regionalSnapshot.regionalObservations,
      ["CA-ON", phacRow("CA-ON", 38)],
      ["CA-YT", phacRow("CA-YT", 0)],
    ],
    sourceProfiles: {
      ...regionalSnapshot.sourceProfiles,
      "phac-fixture": {
        sourceDataAsOf: "2026-12-12",
        retrievedOn: "2026-12-24",
      },
    },
  };
  const data = measlesMapData(candidate);
  const build = (selectedRegion, regionalScope) =>
    buildMeaslesView({ data, details: idle, selectedRegion, regionalScope });
  const both = build(ontario, "USA+CAN");
  assert.equal(both.selection.formattedValue, "38 cases");
  assert.match(
    both.selection.explanation,
    /PHAC reported confirmed and probable/,
  );
  assert.match(both.selection.status, /PHAC.*2026-12-12/);
  assert.equal(both.details.regionalCountry, "CAN");
  assert.deepEqual(both.legend.secondary.scale, [0, 3000]);
  assert.deepEqual(both.legend.tertiary.scale, [0, 750]);
  for (const legend of [both.legend.secondary, both.legend.tertiary]) {
    const upper = legend.scale[1];
    assert.equal(legend.maxSuffix, "+");
    assert.equal(legend.metricColor(upper * 3), legend.metricColor(upper));
    assert.notEqual(legend.metricColor(38), legend.metricColor(0));
  }
  assert.equal(
    both.globe.getAreaColor(ontario),
    both.legend.tertiary.metricColor(38),
  );
  assert.equal(
    both.globe.getAreaColor(yukon),
    both.legend.tertiary.metricColor(0),
  );
  assert.notEqual(both.globe.getAreaColor(yukon), NO_DATA_COLOR);
  assert.equal(
    both.globe.getAreaColor(texas),
    both.legend.secondary.metricColor(192),
  );
  assert.equal(both.globe.getAreaColor(canada), both.legend.metricColor(4));
  const canadaOnly = build(ontario, "CAN");
  assert.deepEqual(canadaOnly.legend.secondary.scale, [0, 750]);
  assert.equal(canadaOnly.legend.tertiary, undefined);
  assert.equal(build(ontario, null).selection.value, 38);
  assert.equal(build(ontario, null).globe.getAreaColor(ontario), NO_DATA_COLOR);
  const mode = both.globe.geographyMode;
  const close = globeAreasFor(mode, REGION_ZOOM_SCALE, ontario);
  assert.ok(close.regions.some((a) => a.id === "CA-ON"));
  assert.ok(close.regions.some((a) => a.id === "US-TX"));
  assert.ok(close.countries.some((a) => String(a.id) === "484"));
  assert.equal(
    focusScaleForGeography(canada, 1400, mode),
    REGION_ZOOM_SCALE - 1,
  );
  const projection = geoOrthographic()
    .scale(850)
    .translate([425, 425])
    .rotate([100, -45, 0]);
  assert.equal(both.globe.getRegionalScope(projection, 850, 850), "USA+CAN");
  assert.throws(
    () => privateMeaslesPreview("invalid", "phac"),
    /MEASLES_CANDIDATE_ID/,
  );
});
