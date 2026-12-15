import { scaleSequential, interpolateBlues } from "d3";
import { NO_DATA_COLOR } from "./influenza.js";

export const mexicoColor = scaleSequential(interpolateBlues)
  .domain([0, 100])
  .clamp(true);
export const patientSettings = {
  outpatient: "Outpatients",
  hospitalized: "Hospitalized",
  pooled: "Pooled: outpatients + hospitalized",
};
export function hasClassifiedShare(row) {
  return row?.status === "valid" && Number.isFinite(row.value);
}
export function mexicoAreaColor(area, observations) {
  const row = observations.get(area.id);
  return area.properties.adm0_a3 === "MEX" && hasClassifiedShare(row)
    ? mexicoColor(row.value)
    : NO_DATA_COLOR;
}
export function mexicoAreaDescription(area, observations, snapshotDate) {
  if (area.properties.adm0_a3 !== "MEX")
    return `${area.properties.name}: outside Mexico classification metric coverage`;
  const row = observations.get(area.id);
  return `${area.properties.name}: ${hasClassifiedShare(row) ? `${row.value.toFixed(2)}% influenza-confirmed share of classified USMER cases; ${row.confirmed}/${row.classified}` : "no classified cases available"} · ${patientSettings[row?.patientSetting] ?? ""} · symptom onset ${row?.periodStart ?? ""} to ${row?.periodEnd ?? ""} · Mexico DGE/SISVER snapshot ${snapshotDate}. Not specimen test positivity.`;
}
