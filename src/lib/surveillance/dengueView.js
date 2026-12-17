import { scaleSequential, interpolateYlOrRd } from "d3";
import { metrics, formatValue } from "./catalog.js";
import { countryCodeFor, NO_DATA_COLOR } from "../influenza.js";

export const dengueMetric = metrics.dengue_suspected_cases;
export const dengueColor = scaleSequential(interpolateYlOrRd)
  .domain(dengueMetric.scale)
  .clamp(true);
export function dengueForArea(area, rows) {
  if (["USA", "CAN"].includes(area?.properties.adm0_a3))
    return rows.get(area.id);
  return rows.get(countryCodeFor(area));
}
export function dengueAreaColor(area, rows, color = dengueColor) {
  const row = dengueForArea(area, rows);
  return row?.status === "reported" ? color(row.value) : NO_DATA_COLOR;
}
export function dengueAreaDescription(area, rows) {
  const row = dengueForArea(area, rows);
  const scope =
    area?.properties.adm0_a3 &&
    row?.observedLocationLevel !== "subnational" &&
    area?.properties.adm0_a3 !== "CAN"
      ? " — national value, not state/province data"
      : "";
  const label =
    row?.sourceDetails.reportLabel ?? `Reporting ${row?.period.granularity}`;
  const definition =
    row?.sourceDetails.coverageNote ??
    (row?.metricId === "dengue_suspected_cases"
      ? "Source-reported suspected dengue cases"
      : "Source-reported dengue cases");
  return row?.status === "reported"
    ? `${area.properties.name}: ${formatValue(row.value, dengueMetric)} — ${label} ${row.period.start} to ${row.period.end} — ${row.source?.publisher ?? "PAHO"} — ${definition}${scope}`
    : `${area.properties.name}: no accepted dengue observation${scope}`;
}

export function dengueCardExplanation(row, description, area) {
  if (!row)
    return area?.properties.adm0_a3 === "CAN"
      ? `No verified 2026 province-level dengue case report is connected for ${area.properties.name}. Older national and provincial reports are excluded from this view.`
      : description;
  if (row.countryCode === "CAN" && row.status !== "reported")
    return "No verified 2026 Canadian dengue case count is connected. Older national and provincial reports are excluded from this view.";
  const label =
    row.sourceDetails.reportLabel ??
    (row.period.granularity === "month" ? "Monthly report" : "Weekly report");
  const scope =
    area?.properties.adm0_a3 &&
    row?.observedLocationLevel !== "subnational" &&
    area?.properties.adm0_a3 !== "CAN"
      ? " National observation, not state/province data."
      : "";
  return `${row.sourceDetails.coverageNote ?? description} ${label}: ${row.period.start} to ${row.period.end}.${scope}`;
}

export function dengueFreshness(row, profiles, area, coverage) {
  if (!row)
    return area?.properties.adm0_a3 === "CAN"
      ? `Provincial source review: ${coverage.provinceReviewDate}. No ${coverage.reportingYear} provincial count verified; this is not zero.`
      : null;
  const profile = profiles[row.source.id];
  const checked = profile.lastCheckedOn ?? profile.retrievedOn;
  if (row.status !== "reported")
    return `No count supplied in this saved ${row.source.publisher} report. Source checked ${checked}.`;
  return `Most recent usable data in the saved ${row.source.publisher} snapshot. ${profile.sourceDataAsOf ? `Data provided through ${profile.sourceDataAsOf}. ` : ""}Source checked ${checked}.${row.provisional ? " Provisional." : ""}`;
}
