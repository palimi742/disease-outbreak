import { continentByCode } from "./continents.js";
import { feature } from "topojson-client";
import topology from "../data/geography/world-regions.json" with { type: "json" };
import { regions, searchAreas, allCountries } from "./globeAreas.js";
import { countryCodeFor, NO_DATA_COLOR } from "./influenza.js";

export const worldRegions = [
  ...regions,
  ...feature(topology, topology.objects.regions).features,
];
const parentIds = new Map(
  allCountries.map((area) => [countryCodeFor(area), String(area.id)]),
);
const groups = new Map();
const parents = new Map();
for (const region of worldRegions) {
  const parent = parentIds.get(countryCodeFor(region));
  if (!parent) throw Error("Unknown country for " + region.id);
  if (!groups.has(parent)) groups.set(parent, []);
  groups.get(parent).push(region);
  parents.set(region.id, parent);
}
const countryNames = new Map(
  allCountries.map((area) => [countryCodeFor(area), area.properties.name]),
);
export const worldSearchAreas = [
  ...searchAreas.slice(0, -regions.length),
  ...worldRegions.map((area) => ({
    ...area,
    properties: {
      ...area.properties,
      countryName: countryNames.get(countryCodeFor(area)),
    },
  })),
];
const continents = Array.from(new Set(continentByCode.values()), (name) => ({
  name,
  countries: worldSearchAreas
    .filter(
      (a) =>
        !parents.has(a.id) && continentByCode.get(countryCodeFor(a)) === name,
    )
    .sort((a, b) => a.properties.name.localeCompare(b.properties.name)),
}));
export function worldMode(observations) {
  const split = new Set();
  for (const code of observations.keys()) {
    const parent = parents.get(code);
    if (parent) split.add(parent);
  }
  const reported = worldSearchAreas
    .filter(
      (a) => parents.has(a.id) && observations.get(a.id)?.status === "reported",
    )
    .sort(
      (a, b) =>
        a.properties.countryName.localeCompare(b.properties.countryName) ||
        a.properties.name.localeCompare(b.properties.name),
    );
  const coverage = continents.map(({ name, countries }) => ({
    name,
    countries: countries.map((area) => ({
      area,
      national: observations.get(countryCodeFor(area))?.status === "reported",
      regional:
        groups
          .get(String(area.id))
          ?.filter((r) => observations.get(r.id)?.status === "reported")
          .length ?? 0,
    })),
  }));
  return { groups, split, parents, reported, coverage };
}

// The original three adapters use different observation formats and zoom rules.
// Only list direct measurements. In particular, don't count a national fallback
// as a measured subdivision when building the search menu.
export function extendPreview(view, selected) {
  if (!view) return view;
  const observations = new Map();
  for (const area of searchAreas) {
    const row = view.getObservation(area);
    if (!row) continue;
    const regional = parents.has(area.id);
    if (
      regional &&
      (view.id === "influenza"
        ? row.areaId !== area.id
        : view.id === "dengue" && row.observedLocationLevel !== "subnational")
    )
      continue;
    if (row.status === "reported" || row.status === "valid") {
      observations.set(regional ? area.id : countryCodeFor(area), {
        status: "reported",
      });
    }
  }
  const mode = worldMode(observations);
  const result = {
    ...view,
    searchAreas: worldSearchAreas,
    coverage: mode.coverage,
    reported: mode.reported,
  };
  if (!selected?.properties.worldRegion) return result;
  const message =
    "No subdivision report is available. Select the country to check its national report.";
  return {
    ...result,
    selection: { value: null, formattedValue: "No data", explanation: message },
    details: { content: message },
    getObservation: (area) =>
      area?.properties.worldRegion ? null : view.getObservation(area),
    globe: {
      ...view.globe,
      geographyMode: { ...mode, baseMode: view.globe.geographyMode },
      getAreaColor: (area, scope) =>
        area.properties.worldRegion
          ? NO_DATA_COLOR
          : view.globe.getAreaColor(area, scope),
      getAreaDescription: (area, scope) =>
        area.properties.worldRegion
          ? area.properties.name + " — No data"
          : view.globe.getAreaDescription(area, scope),
    },
  };
}
