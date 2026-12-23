import { feature } from "topojson-client";
import world from "../data/geography/countries-110m.json" with { type: "json" };
import regionalWorld from "../data/geography/north-america-regions.json" with { type: "json" };

export const allCountries = feature(world, world.objects.countries).features;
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
export const searchAreas = [...allCountries, ...regions];

// Keep existing regional geometry as the default. National-only surveillance
// can opt into whole-country shapes until the regional label zoom threshold.
export const REGION_ZOOM_SCALE = 850;
export const COUNTRY_OVERVIEW = "country-overview";
const nationalOverview = { countries: nationalAreas, regions: [] };
const regionalView = { countries, regions };
export function globeAreasFor(mode, scale) {
  return mode === COUNTRY_OVERVIEW && scale < REGION_ZOOM_SCALE
    ? nationalOverview
    : regionalView;
}

// Selecting a country must not automatically zoom into its unavailable
// subdivisions. Searching for a region must reveal its actual geometry.
export function focusScaleForGeography(area, scale, mode) {
  if (mode !== COUNTRY_OVERVIEW) return scale;
  if (splitCountryIds.has(String(area.id)))
    return Math.min(scale, REGION_ZOOM_SCALE - 1);
  if (regions.some((region) => region.id === area.id))
    return Math.max(scale, REGION_ZOOM_SCALE);
  return scale;
}
