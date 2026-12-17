import { scaleSequential, interpolateYlOrRd } from "d3";
import { metrics, formatValue } from "./catalog.js";
import { countryCodeFor, NO_DATA_COLOR } from "../influenza.js";

export const dengueMetric = metrics.dengue_suspected_cases;
export const dengueColor = scaleSequential(interpolateYlOrRd)
  .domain(dengueMetric.scale)
  .clamp(true);
export function dengueForArea(area, rows) {
  return rows.get(countryCodeFor(area));
}
export function dengueAreaColor(area, rows, color = dengueColor) {
  const row = dengueForArea(area, rows);
  return row?.status === "reported" ? color(row.value) : NO_DATA_COLOR;
}
export function dengueAreaDescription(area, rows) {
  const row = dengueForArea(area, rows);
  const scope = area?.properties.adm0_a3
    ? " — national value, not state/province data"
    : "";
  return row?.status === "reported"
    ? `${area.properties.name}: ${formatValue(row.value, dengueMetric)} — ${row.metricId === "dengue_reported_cases" ? "reported dengue" : "suspected dengue"} — ${row.source?.publisher ?? "PAHO"} — reporting ${row.period.granularity} ${row.period.start} to ${row.period.end}${scope}`
    : `${area.properties.name}: no accepted dengue observation${scope}`;
}
