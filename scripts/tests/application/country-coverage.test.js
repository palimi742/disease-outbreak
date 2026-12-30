import test from "node:test";
import assert from "node:assert/strict";
import { geoArea, geoContains, geoOrthographic, geoPath } from "d3";
import codes from "../../../src/data/geography/country-codes.json" with { type: "json" };
import { allCountries, searchAreas } from "../../../src/lib/globeAreas.js";
import { countryCodeFor } from "../../../src/lib/influenza.js";
import { focusForArea } from "../../../src/lib/globeFocus.js";
import { searchLocations } from "../../../src/lib/locationSearch.js";

test("Every numeric country code resolves to one searchable, focusable outline", () => {
  for (const [id, code] of Object.entries(codes)) {
    const matches = allCountries.filter(
      (area) => countryCodeFor(area) === code,
    );
    assert.equal(matches.length, 1, code);
    const [area] = matches;
    assert.equal(area.id, id);
    assert.ok(
      searchLocations(searchAreas, area.properties.name).some(
        (match) => match.id === area.id,
      ),
      code,
    );
    assert.ok(geoArea(area) > 0 && geoArea(area) < 2 * Math.PI, code);
    const { rotation, scale } = focusForArea(area);
    const path = geoPath(geoOrthographic().rotate(rotation).scale(scale))(area);
    assert.ok(path && !path.includes("NaN"), code);
  }
});
test("French Guiana and Svalbard have separate selection geometry", () => {
  for (const [id, parent, point] of [
    ["254", "250", [-53, 4]],
    ["744", "578", [16, 78]],
  ]) {
    assert.ok(
      geoContains(
        allCountries.find((a) => a.id === id),
        point,
      ),
    );
    assert.ok(
      !geoContains(
        allCountries.find((a) => a.id === parent),
        point,
      ),
    );
  }
});

import {
  globeAreasFor,
  NATIONAL_ONLY,
  regions,
} from "../../../src/lib/globeAreas.js";
test("National-only maps keep full countries at high zoom except an explicitly selected subdivision", () => {
  const usa = regions.find((area) => countryCodeFor(area) === "USA");
  const national = globeAreasFor(NATIONAL_ONLY, 4000, null);
  assert.equal(national.countries.length, allCountries.length);
  assert.equal(national.regions.length, 0);
  const focused = globeAreasFor(NATIONAL_ONLY, 4000, usa);
  assert.ok(focused.regions.includes(usa));
  assert.ok(!focused.countries.some((area) => countryCodeFor(area) === "USA"));
  assert.ok(focused.countries.some((area) => countryCodeFor(area) === "CAN"));
});
