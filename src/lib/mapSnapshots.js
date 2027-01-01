import { mapColor } from "./views/mapColor.js";
import { interpolateYlOrRd } from "d3";
import { metrics } from "./surveillance/catalog.js";
const emptyMap = new Map();
const noCountries = new Set();
const metric = { ...metrics.dengue_reported_cases, scale: [0, 100000] };
const color = mapColor([0, 25, 500, 5000, 100000], interpolateYlOrRd);
// Decoding compact serving data does not perform ingestion or scan source history.
export function influenzaMapData(snapshot, enabled = true) {
  return {
    enabled,
    ready: Boolean(snapshot),
    week: snapshot?.week,
    cdcWeek: snapshot?.cdcWeek,
    phacWeek: snapshot?.phacWeek,
    observations:
      snapshot && enabled ? new Map(snapshot.observations) : emptyMap,
    regionalObservations:
      snapshot && enabled ? new Map(snapshot.regionalObservations) : emptyMap,
    regionalCountries:
      snapshot && enabled ? new Set(snapshot.regionalCountries) : noCountries,
    sourceUrl: snapshot?.sourceUrl,
  };
}
export function dengueMapData(snapshot, enabled = true) {
  const profiles = snapshot?.sourceProfiles ?? {};
  return {
    ready: Boolean(snapshot),
    observations:
      snapshot && enabled
        ? new Map(
            snapshot.observations.map(([id, row]) => [
              id,
              { ...row, source: profiles[row.sourceId].source },
            ]),
          )
        : emptyMap,
    sourceProfiles: profiles,
    coverage: snapshot?.coverage ?? {},
    metric,
    color,
    description:
      "2026 dengue reports. Reporting periods and case definitions vary by source. Missing reports are not zero.",
    publicationBlockers: [],
  };
}
