import { mapColor } from "./views/mapColor.js";
import { interpolateYlOrRd } from "d3";
import codes from "../data/geography/country-codes.json" with { type: "json" };

export const NO_DATA_COLOR = "#62615f";
// A fixed domain makes the same percentage the same color in every week.
export const positivityColor = mapColor([0, 1, 10, 40, 100], interpolateYlOrRd);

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

// Resolve each country independently. A historical selection never borrows
// future observations. Within a week, prefer the user's selected source.
export function nationalObservationsWithFallback(data, week, source) {
  const priority = [
    ...new Set([source, "SENTINEL", "NONSENTINEL", "NOTDEFINED"]),
  ];
  const resolved = observationsFor(data, week, source);
  const best = new Map();
  for (const row of data.observations) {
    if (!hasPositivity(row) || row.weekStart > week) continue;
    const previous = best.get(row.countryCode);
    if (
      !previous ||
      row.weekStart > previous.weekStart ||
      (row.weekStart === previous.weekStart &&
        priority.indexOf(row.surveillanceSource) <
          priority.indexOf(previous.surveillanceSource))
    )
      best.set(row.countryCode, row);
  }
  for (const [code, row] of best) {
    const fallbackReason =
      row.weekStart !== week
        ? "latest_available_national"
        : row.surveillanceSource !== source
          ? "alternate_national_source"
          : null;
    resolved.set(code, {
      ...row,
      requestedWeek: week,
      requestedSource: source,
      fallbackReason,
    });
  }
  return resolved;
}

export function nationalObservationLabel(row) {
  const source =
    {
      SENTINEL: "Sentinel",
      NONSENTINEL: "Non-sentinel",
      NOTDEFINED: "Source undefined",
    }[row.surveillanceSource] ?? row.surveillanceSource;
  const fallback =
    row.fallbackReason === "latest_available_national"
      ? "Latest available national fallback"
      : row.fallbackReason === "alternate_national_source"
        ? "National fallback from another surveillance source"
        : "National observation";
  return `${fallback} — WHO FluNet — ${source} — week starting ${row.weekStart}`;
}

// A Set enables countries independently; boolean support keeps older callers valid.
export function regionalDataEnabled(area, enabled) {
  const country = area?.properties.adm0_a3;
  return enabled instanceof Set
    ? enabled.has(country)
    : enabled && country === "USA";
}

// Prefer a usable state observation; otherwise expose the national value.
export function observationForArea(area, national, regional, regionalEnabled) {
  const state = regionalDataEnabled(area, regionalEnabled)
    ? regional.get(area.id)
    : null;
  if (hasPositivity(state)) return state;
  return national.get(countryCodeFor(area));
}

export function areaColor(
  area,
  observations,
  regional = new Map(),
  regionalEnabled = false,
) {
  const row = observationForArea(area, observations, regional, regionalEnabled);
  return hasPositivity(row) ? positivityColor(row.positivity) : NO_DATA_COLOR;
}

export function areaDescription(
  area,
  observations,
  enabled,
  regional = new Map(),
  regionalEnabled = false,
) {
  const name = area.properties.name;
  if (!enabled) return name;
  const stateMode = regionalDataEnabled(area, regionalEnabled);
  const state = stateMode ? regional.get(area.id) : null;
  const row = observationForArea(area, observations, regional, regionalEnabled);
  if (stateMode && hasPositivity(state))
    return `${name}: ${row.positivity.toFixed(2)}% — ${row.sourceName ?? "CDC clinical labs"} — ${row.periodStart} to ${row.periodEnd}`;
  const scope = area.properties.adm0_a3
    ? stateMode
      ? " — WHO national fallback; regional value unavailable"
      : " — national value, not state/province data"
    : "";
  return hasPositivity(row)
    ? `${name}: ${row.positivity.toFixed(2)}% influenza positivity — ${nationalObservationLabel(row)}${scope}`
    : `${name}: no usable influenza data for this week/source${scope}`;
}
