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
export const US_REGIONAL_OVERVIEW = "us-regional-overview";
export const NORTH_AMERICAN_MEASLES_OVERVIEW =
  "north-american-measles-overview";
const subdivisionCountryIds = { USA: "840", CAN: "124", MEX: "484" };
const nationalOverview = { countries: nationalAreas, regions: [] };
const regionalView = { countries, regions };
export function globeAreasFor(mode, scale, selectedRegion) {
  if (
    mode === US_REGIONAL_OVERVIEW ||
    mode === NORTH_AMERICAN_MEASLES_OVERVIEW
  ) {
    if (scale < REGION_ZOOM_SCALE) return nationalOverview;
    // Only split countries with regional coverage, or explicitly selected
    // subdivisions. A national report must never color a subdivision.
    const split = new Set(
      mode === NORTH_AMERICAN_MEASLES_OVERVIEW ? ["840", "124"] : ["840"],
    );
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
    ![
      COUNTRY_OVERVIEW,
      US_REGIONAL_OVERVIEW,
      NORTH_AMERICAN_MEASLES_OVERVIEW,
    ].includes(mode)
  )
    return scale;
  if (
    mode === COUNTRY_OVERVIEW
      ? splitCountryIds.has(String(area.id))
      : String(area.id) === "840" ||
        (mode === NORTH_AMERICAN_MEASLES_OVERVIEW && String(area.id) === "124")
  )
    return Math.min(scale, REGION_ZOOM_SCALE - 1);
  if (regions.some((region) => region.id === area.id))
    return Math.max(scale, REGION_ZOOM_SCALE);
  return scale;
}
