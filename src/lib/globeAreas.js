import { feature } from "topojson-client";
import world from "../data/geography/countries-110m.json" with { type: "json" };
import regionalWorld from "../data/geography/north-america-regions.json" with { type: "json" };

import supplemental from "../data/geography/supplemental-countries.json" with { type: "json" };

// The coarse atlas groups these territories with their administering countries.
// Reuse the original rings so neither area inherits an overlapping national fill.
const base = feature(world, world.objects.countries).features;
function separateTerritory(parentId, id, name, belongs, extra = []) {
  const parent = base.find((area) => area.id === parentId);
  const polygons = parent.geometry.coordinates;
  const territory = polygons.filter(belongs);
  if (!territory.length || territory.length === polygons.length)
    throw new Error("Unexpected atlas geometry for " + name);
  parent.geometry.coordinates = polygons.filter((p) => !belongs(p));
  return {
    type: "Feature",
    id,
    properties: { name },
    geometry: { type: "MultiPolygon", coordinates: [...territory, ...extra] },
  };
}
const guiana = separateTerritory(
  "250",
  "254",
  "French Guiana",
  (p) => p[0][0][0] < -40,
);
const svalbard = separateTerritory(
  "578",
  "744",
  "Svalbard and Jan Mayen",
  (p) => p[0][0][1] > 74,
  [supplemental.janMayen],
);
const kosovo = base.find((area) => area.properties.name === "Kosovo");
kosovo.id = "country:XKX";
kosovo.properties = { ...kosovo.properties, adm0_a3: "XKX" };
export const allCountries = [...base, guiana, svalbard, ...supplemental.areas];
const splitCountryIds = new Set(["840", "124", "484"]);
const nationalAreas = allCountries.map((country) => ({
  ...country,
  id: country.id ?? `country:${country.properties.name}`,
}));
export const countries = nationalAreas.filter(
  (country) => !splitCountryIds.has(String(country.id)),
);
export const regions = feature(
  regionalWorld,
  regionalWorld.objects.regions,
).features;
export const searchAreas = [...nationalAreas, ...regions];

// Keep existing regional geometry as the default. National-only surveillance
// can opt into whole-country shapes until the regional label zoom threshold.
export const REGION_ZOOM_SCALE = 850;
export const NATIONAL_ONLY = "national-only";
export const COUNTRY_OVERVIEW = "country-overview";
export const US_REGIONAL_OVERVIEW = "us-regional-overview";
export const NORTH_AMERICAN_MEASLES_OVERVIEW =
  "north-american-measles-overview";
export const MEXICO_OVERVIEW = "mexico-overview";
export const US_CANADA_OVERVIEW = NORTH_AMERICAN_MEASLES_OVERVIEW;
const splitByMode = new Map([
  [NATIONAL_ONLY, []],
  [US_REGIONAL_OVERVIEW, ["840"]],
  [US_CANADA_OVERVIEW, ["840", "124"]],
  [MEXICO_OVERVIEW, ["484"]],
  [COUNTRY_OVERVIEW, [...splitCountryIds]],
]);
const subdivisionCountryIds = { USA: "840", CAN: "124", MEX: "484" };
const nationalOverview = { countries: nationalAreas, regions: [] };
const regionalView = { countries, regions };
export function globeAreasFor(mode, scale, selectedRegion) {
  if (mode?.groups && Object.hasOwn(mode, "baseMode")) {
    const base = globeAreasFor(mode.baseMode, scale, selectedRegion);
    const parent = mode.parents.get(selectedRegion?.id);
    if (scale < REGION_ZOOM_SCALE || !parent) return base;
    return {
      countries: base.countries.filter((a) => String(a.id) !== parent),
      regions: [...base.regions, ...mode.groups.get(parent)],
    };
  }
  if (mode?.groups) {
    if (scale < REGION_ZOOM_SCALE) return nationalOverview;
    const split = new Set(mode.split);
    const selectedParent = mode.parents.get(selectedRegion?.id);
    if (selectedParent) split.add(selectedParent);
    return {
      countries: nationalAreas.filter((a) => !split.has(String(a.id))),
      regions: [...split].flatMap((id) => mode.groups.get(id)),
    };
  }
  if (mode !== COUNTRY_OVERVIEW && splitByMode.has(mode)) {
    if (scale < REGION_ZOOM_SCALE) return nationalOverview;
    const split = new Set(splitByMode.get(mode));
    const selectedSubdivision = regions.find(
      (region) => region.id === selectedRegion?.id,
    );
    if (selectedSubdivision)
      split.add(subdivisionCountryIds[selectedSubdivision.properties.adm0_a3]);
    return {
      countries: nationalAreas.filter((area) => !split.has(String(area.id))),
      regions: regions.filter((area) =>
        split.has(subdivisionCountryIds[area.properties.adm0_a3]),
      ),
    };
  }
  return mode === COUNTRY_OVERVIEW && scale < REGION_ZOOM_SCALE
    ? nationalOverview
    : regionalView;
}

// Selecting a country must not automatically zoom into its unavailable
// subdivisions. Searching for a region must reveal its actual geometry.
export function focusScaleForGeography(area, scale, mode) {
  if (
    mode?.groups &&
    Object.hasOwn(mode, "baseMode") &&
    !area.properties?.worldRegion
  )
    return focusScaleForGeography(area, scale, mode.baseMode);
  if (mode?.groups) {
    if (mode.parents.has(area.id)) return Math.max(scale, REGION_ZOOM_SCALE);
    return mode.split.has(String(area.id))
      ? Math.min(scale, REGION_ZOOM_SCALE - 1)
      : scale;
  }
  const split = splitByMode.get(mode);
  if (!split) return scale;
  if (split.includes(String(area.id)))
    return Math.min(scale, REGION_ZOOM_SCALE - 1);
  if (regions.some((region) => region.id === area.id))
    return Math.max(scale, REGION_ZOOM_SCALE);
  return scale;
}
