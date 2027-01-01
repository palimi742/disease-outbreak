import { additionalDiseases, additionalMetrics } from "./nationalCatalog.js";
export const diseases = {
  ...Object.fromEntries(
    Object.entries(additionalDiseases).map(([id, [name, aliases]]) => [
      id,
      { id, name, aliases },
    ]),
  ),
  rubella: { id: "rubella", name: "Rubella", aliases: ["German measles"] },
  rsv: { id: "rsv", name: "RSV", aliases: ["respiratory syncytial virus"] },
  influenza: { id: "influenza", name: "Influenza", aliases: ["flu"] },
  dengue: { id: "dengue", name: "Dengue", aliases: ["dengue fever"] },
  measles: { id: "measles", name: "Measles", aliases: ["rubeola"] },
};
const notificationMetrics = {};
for (const id of ["cholera", "rubella", "mpox", "yellow_fever", "west_nile"]) {
  const key = id + "_notifications";
  notificationMetrics[key] = {
    id: key,
    name: (id === "cholera" ? "Cholera" : diseases[id].name) + " notifications",
    kind: "count",
    unit: "cases",
    scale: [0, 50],
    componentsRequired: false,
    definition:
      "Notifications under local reporting rules. Classification and periods vary by jurisdiction.",
  };
}
export const metrics = {
  ...notificationMetrics,
  sentinel_detection_percent: {
    id: "sentinel_detection_percent",
    name: "Weekly sentinel detection rate",
    kind: "proportion",
    unit: "percent",
    scale: [0, 30],
    componentsRequired: false,
    definition:
      "KDCA source-reported percentage from national respiratory sentinel surveillance.",
  },
  ...additionalMetrics,
  rubella_provisional_reported_cases: {
    id: "rubella_provisional_reported_cases",
    name: "Provisional reported rubella cases",
    kind: "count",
    unit: "cases",
    scale: [0, 75],
    definition:
      "WHO monthly rubella total by month of onset. Reports are provisional and coverage varies by country.",
    componentsRequired: false,
  },
  rsv_reported_three_week_positivity: {
    id: "rsv_reported_three_week_positivity",
    name: "RSV three-week average test positivity",
    kind: "proportion",
    unit: "percent",
    scale: [0, 70],
    definition:
      "Source-reported centered three-week average RSV test positivity. No denominator is inferred.",
    componentsRequired: false,
  },
  rv_ev_weekly_detections: {
    id: "rv_ev_weekly_detections",
    name: "Weekly rhinovirus/enterovirus detections",
    kind: "count",
    unit: "detections",
    scale: [0, 5000],
    componentsRequired: false,
    definition:
      "CDC NREVSS combined rhinovirus/enterovirus laboratory detections.",
  },
  rv_ev_cumulative_detections: {
    id: "rv_ev_cumulative_detections",
    name: "Cumulative rhinovirus/enterovirus detections",
    kind: "count",
    unit: "detections",
    scale: [0, 1500],
    componentsRequired: false,
    definition:
      "DGE combined rhinovirus/enterovirus PCR detections by residence and symptom onset.",
  },
  rsv_cumulative_detections: {
    id: "rsv_cumulative_detections",
    name: "Cumulative RSV PCR detections",
    kind: "count",
    unit: "detections",
    scale: [0, 1500],
    componentsRequired: false,
    definition:
      "DGE records with RSV, RSV A or RSV B by state of residence and symptom onset.",
  },
  rsv_positivity: {
    id: "rsv_positivity",
    name: "RSV test positivity",
    kind: "proportion",
    unit: "percent",
    scale: [0, 70],
    definition:
      "Weekly RSV detections divided by specimens processed for RSV in the selected surveillance setting. Testing practices vary. This percentage does not measure population prevalence.",
    componentsRequired: true,
  },
  measles_provisional_reported_cases: {
    id: "measles_provisional_reported_cases",
    name: "Provisional reported measles cases",
    kind: "count",
    unit: "cases",
    scale: [0, 5000],
    definition:
      "WHO monthly source-reported measles total, including clinically compatible (temporarily including pending cases), epidemiologically linked and laboratory-confirmed cases. Counts are provisional; reporting completeness is unknown.",
    componentsRequired: false,
  },
  measles_cdc_confirmed_resident_cases: {
    id: "measles_cdc_confirmed_resident_cases",
    name: "CDC confirmed measles cases among US residents",
    kind: "count",
    unit: "cases",
    scale: [0, 3000],
    definition:
      "CDC jurisdiction-reported confirmed measles cases among US residents, excluding international visitors and probable cases; preliminary year-to-date counts.",
    componentsRequired: false,
  },
  measles_phac_confirmed_probable_cases: {
    id: "measles_phac_confirmed_probable_cases",
    name: "PHAC reported confirmed and probable measles cases",
    kind: "count",
    unit: "cases",
    scale: [0, 750],
    definition:
      "PHAC province/territory-reported confirmed and probable measles cases, epidemiological year-to-date; probable-case reporting is not systematic across jurisdictions. Separately reported international visitors are excluded.",
    componentsRequired: false,
  },
  influenza_test_positivity: {
    id: "influenza_test_positivity",
    name: "Influenza test positivity",
    kind: "proportion",
    unit: "percent",
    scale: [0, 100],
    definition:
      "Positive influenza surveillance specimens divided by tested specimens; surveillance populations differ by source.",
    componentsRequired: true,
  },
  influenza_confirmed_share_classified_usmer: {
    id: "influenza_confirmed_share_classified_usmer",
    name: "Influenza-confirmed share of classified USMER cases",
    kind: "proportion",
    unit: "percent",
    scale: [0, 100],
    definition:
      "Classification 3 divided by classifications 3 plus 7, USMER only.",
    componentsRequired: true,
  },
  dengue_suspected_cases: {
    id: "dengue_suspected_cases",
    name: "Reported suspected dengue cases",
    kind: "count",
    unit: "cases",
    scale: [0, 20000],
    definition:
      "Source-reported suspected cases, including laboratory-confirmed cases; national definitions vary.",
    componentsRequired: false,
  },
  dengue_reported_cases: {
    id: "dengue_reported_cases",
    name: "Reported dengue cases",
    kind: "count",
    unit: "cases",
    scale: [0, 20000],
    definition:
      "WHO source-reported total dengue cases, including suspected and confirmed cases; national definitions vary.",
    componentsRequired: false,
  },
  dengue_confirmed_probable_cases: {
    id: "dengue_confirmed_probable_cases",
    name: "Confirmed and probable dengue cases",
    kind: "count",
    unit: "cases",
    scale: [0, 100000],
    definition:
      "CDC ArboNET confirmed and probable human cases among residents of an identified US state/DC or the 50-state/DC national aggregate; locally acquired and travel associated, territories excluded.",
    componentsRequired: false,
  },
  dengue_travel_laboratory_cases: {
    id: "dengue_travel_laboratory_cases",
    name: "Travel-related dengue laboratory cases (NML only)",
    kind: "count",
    unit: "cases",
    scale: [0, 100000],
    definition:
      "PHAC pilot laboratory-based travel-related cases identified at NML; partial Canadian testing coverage, not a complete national total.",
    componentsRequired: false,
  },
  dengue_reported_incidence: {
    id: "dengue_reported_incidence",
    name: "Reported dengue incidence",
    kind: "rate",
    unit: "cases_per_100000",
    scale: [0, 1000],
    definition:
      "Source-reported suspected cases per 100,000 population for the specified period.",
    componentsRequired: false,
  },
};
export function formatValue(value, metric) {
  if (!Number.isFinite(value)) return "No data";
  if (metric.id?.startsWith("rv_ev_"))
    return (
      value.toLocaleString("en-US") +
      " combined rhinovirus/enterovirus " +
      (value === 1 ? "detection" : "detections")
    );
  if (metric.unit === "detections")
    return (
      value.toLocaleString("en-US") +
      (value === 1 ? " detection" : " detections")
    );
  if (metric.unit === "percent") return `${value.toFixed(2)}%`;
  if (metric.unit === "cases" && value === 1) return "1 case";
  if (metric.unit === "cases") return `${value.toLocaleString("en-US")} cases`;
  return `${value.toLocaleString("en-US")} per 100,000`;
}
