import { merge } from "topojson-client";
import topology from "../data/geography/north-america-regions.json" with { type: "json" };

// State and DC footprint of the HHS reporting regions. Territories have
// independent atlas entries and cannot inherit a US regional observation.
const membership = [
  "CT ME MA NH RI VT",
  "NJ NY",
  "DE DC MD PA VA WV",
  "AL FL GA KY MS NC SC TN",
  "IL IN MI MN OH WI",
  "AR LA NM OK TX",
  "IA KS MO NE",
  "CO MT ND SD UT WY",
  "AZ CA HI NV",
  "AK ID OR WA",
];
const shapes = new Map(
  topology.objects.regions.geometries.map((g) => [g.id, g]),
);
export const hhsRegions = membership.map((states, index) => {
  const number = index + 1;
  const members = states.split(" ").map((code) => "US-" + code);
  return {
    type: "Feature",
    id: "US-HHS-" + number,
    properties: {
      name: "HHS Region " + number,
      countryName: "United States",
      adm0_a3: "USA",
      worldRegion: true,
      hhsRegion: true,
      members,
    },
    geometry: merge(
      topology,
      members.map((id) => shapes.get(id)),
    ),
  };
});
