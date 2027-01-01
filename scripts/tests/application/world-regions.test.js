import assert from "node:assert/strict";
import test from "node:test";
import { geoArea } from "d3";
import {
  worldRegions,
  worldSearchAreas,
  worldMode,
  extendPreview,
} from "../../../src/lib/worldRegions.js";
import {
  globeAreasFor,
  REGION_ZOOM_SCALE,
  focusScaleForGeography,
} from "../../../src/lib/globeAreas.js";
import { countryCodeFor, NO_DATA_COLOR } from "../../../src/lib/influenza.js";
import { focusForArea } from "../../../src/lib/globeFocus.js";
import { searchLocations } from "../../../src/lib/locationSearch.js";

test("All 4,305 regions have unique IDs, a searchable name, a valid outline and a focusable parent group", () => {
  const mode = worldMode(new Map());
  assert.equal(mode.groups.size, 210);
  assert.equal(worldRegions.length, 4305);
  assert.equal(
    new Set(worldSearchAreas.map((a) => a.id)).size,
    worldSearchAreas.length,
  );
  const searchable = new Set(
    worldSearchAreas.filter((a) => a.properties.name.trim()).map((a) => a.id),
  );
  for (const area of worldRegions) {
    assert.ok(searchable.has(area.id), area.id);
    assert.ok(geoArea(area) > 0 && geoArea(area) < 2 * Math.PI, area.id);
    const focus = focusForArea(area);
    assert.ok(focus?.rotation.every(Number.isFinite), area.id);
    assert.ok(
      focusScaleForGeography(area, focus.scale, mode) >= REGION_ZOOM_SCALE,
    );
    const zoomed = globeAreasFor(mode, REGION_ZOOM_SCALE, area);
    assert.ok(zoomed.regions.includes(area), area.id);
    assert.ok(
      !zoomed.countries.some((c) => countryCodeFor(c) === countryCodeFor(area)),
      area.id,
    );
  }
});
test("The seven navigation groups count separate national and regional reports, including zeros", () => {
  const zero = { status: "reported", value: 0 };
  const mode = worldMode(
    new Map([
      ["GB-WLS", zero],
      ["MEX", zero],
      ["US-TX", zero],
      ["CA-ON", { status: "missing" }],
    ]),
  );
  assert.equal(mode.coverage.length, 7);
  const countries = mode.coverage.flatMap((c) => c.countries);
  assert.equal(new Set(countries.map((c) => countryCodeFor(c.area))).size, 250);
  assert.equal(countries.filter((c) => c.national).length, 1);
  assert.equal(countries.filter((c) => c.regional).length, 2);
  assert.equal(mode.reported.length, 2);
  assert.equal(
    searchLocations(worldSearchAreas, "Sao Paulo Brazil")[0].properties
      .iso_3166_2,
    "BR-SP",
  );
  assert.equal(
    searchLocations(worldSearchAreas, "Wales United Kingdom")[0].id,
    "GB-WLS",
  );
  assert.equal(
    searchLocations(worldSearchAreas, "Tokyo")[0].properties.iso_3166_2,
    "JP-13",
  );
});
test("A national fallback cannot become an international regional observation", () => {
  const tokyo = searchLocations(worldSearchAreas, "Tokyo")[0];
  const view = extendPreview(
    {
      id: "influenza",
      getObservation: () => ({ status: "valid", positivity: 52 }),
      globe: { getAreaColor: () => "red" },
    },
    tokyo,
  );
  assert.equal(view.reported.length, 0);
  assert.equal(view.getObservation(tokyo), null);
  assert.equal(view.globe.getAreaColor(tokyo), NO_DATA_COLOR);
  assert.equal(view.selection.value, null);
  assert.ok(
    globeAreasFor(view.globe.geographyMode, 1500, tokyo).regions.some(
      (a) => a.id === tokyo.id,
    ),
  );
});

test("HHS regions replace US states only in snapshots with HHS observations", () => {
  const mode = worldMode(
    new Map([["US-HHS-6", { status: "reported", value: 0 }]]),
  );
  const zoom = globeAreasFor(mode, REGION_ZOOM_SCALE);
  assert.equal(zoom.regions.length, 10);
  assert.deepEqual(
    mode.reported.map((a) => a.id),
    ["US-HHS-6"],
  );
  const states = worldMode(new Map()).groups.get("840");
  assert.deepEqual(
    zoom.regions.flatMap((a) => a.properties.members).sort(),
    states.map((a) => a.id).sort(),
  );
  for (const area of zoom.regions) {
    const parts = states.filter((s) => area.properties.members.includes(s.id));
    assert.ok(
      Math.abs(geoArea(area) - parts.reduce((sum, s) => sum + geoArea(s), 0)) <
        1e-10,
    );
    assert.ok(focusForArea(area));
    assert.equal(
      searchLocations(mode.searchAreas, area.properties.name)[0].id,
      area.id,
    );
  }
  assert.ok(!mode.searchAreas.some((a) => a.id === "US-TX"));
  assert.ok(
    zoom.regions
      .find((a) => a.id === "US-HHS-6")
      .properties.members.includes("US-TX"),
  );
  assert.ok(
    worldMode(new Map([["US-TX", { status: "reported" }]])).reported.some(
      (a) => a.id === "US-TX",
    ),
  );
});
