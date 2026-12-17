import paho from "../../data/raw/paho/dengue/country-table-ew44-2026.json";
import who from "../data/surveillance/who-dengue.json";
import { publishDengue } from "../lib/surveillance/dengueAdapter.js";
import { acceptBundle } from "../lib/surveillance/contracts.js";
import { worldwideDengueRows } from "../lib/surveillance/dengueSelection.js";
import { metrics } from "../lib/surveillance/catalog.js";
import { scaleSequential, interpolateYlOrRd } from "d3";

const pahoBundle = publishDengue(paho);
const whoBundle = acceptBundle(who);
const observations = worldwideDengueRows([whoBundle, pahoBundle]);
const metric = { ...metrics.dengue_reported_cases, scale: [0, 100000] };
const color = scaleSequential(interpolateYlOrRd)
  .domain(metric.scale)
  .clamp(true);
const sourceProfiles = {
  [who.metadata.source.id]: {
    ...who.metadata,
    sourceDataAsOf: who.metadata.sourceDataAsOf,
  },
  [paho.source.id]: { ...paho, sourceDataAsOf: null },
};
const coverage = {
  sourceLocations: who.locations.length,
  mappedRecords: observations.size,
  reportedLocations: [...observations.values()].filter(
    (row) => row.status === "reported",
  ).length,
  weekly: [...observations.values()].filter(
    (row) => row.status === "reported" && row.period.granularity === "week",
  ).length,
  monthly: [...observations.values()].filter(
    (row) => row.status === "reported" && row.period.granularity === "month",
  ).length,
};
const empty = new Map();
export default function useDengueData(enabled) {
  return {
    ready: true,
    observations: enabled ? observations : empty,
    metric,
    color,
    coverage,
    sourceProfiles,
    description:
      "National dengue reports. Reporting periods and case definitions vary by country. Missing reports are not zero.",
    publicationBlockers: [],
  };
}
