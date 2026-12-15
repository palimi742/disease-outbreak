import { scaleSequential, interpolateYlOrRd } from "d3";
import codes from "../data/country-codes.json" with { type: "json" };

export const NO_DATA_COLOR = "#62615f";
// A fixed domain makes the same percentage the same color in every week.
export const positivityColor = scaleSequential(interpolateYlOrRd)
  .domain([0, 100])
  .clamp(true);

export function countryCodeFor(area) {
  return (
    area?.properties.adm0_a3 ?? codes[String(area?.id).padStart(3, "0")] ?? null
  );
}

export function observationsFor(data, week, source) {
  return new Map(
    data.observations
      .filter(
        (row) => row.weekStart === week && row.surveillanceSource === source,
      )
      .map((row) => [row.countryCode, row]),
  );
}

export function hasPositivity(row) {
  return row?.status === "valid" && Number.isFinite(row.positivity);
}

export function areaColor(area, observations) {
  const row = observations.get(countryCodeFor(area));
  return hasPositivity(row) ? positivityColor(row.positivity) : NO_DATA_COLOR;
}

export function areaDescription(area, observations, enabled) {
  const name = area.properties.name;
  if (!enabled) return name;
  const row = observations.get(countryCodeFor(area));
  const scope = area.properties.adm0_a3
    ? " — national value, not state/province data"
    : "";
  return hasPositivity(row)
    ? `${name}: ${row.positivity.toFixed(2)}% influenza positivity (${row.weekStart}, ${row.surveillanceSource})${scope}`
    : `${name}: no usable influenza data for this week/source${scope}`;
}
