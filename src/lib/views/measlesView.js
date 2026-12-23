import { scaleSequential, interpolateYlOrRd } from "d3";
import { metrics, formatValue } from "../surveillance/catalog.js";
import { countryCodeFor, NO_DATA_COLOR } from "../influenza.js";
import { COUNTRY_OVERVIEW } from "../globeAreas.js";
import { formatDateRange } from "../formatDate.js";
import { createDiseaseView, resolveDetail } from "./diseaseView.js";

export const MEASLES_VIEW_ID = "measles";
const metric = metrics.measles_provisional_reported_cases;
const color = scaleSequential(interpolateYlOrRd)
  .domain(metric.scale)
  .clamp(true);

export function measlesMapData(snapshot, enabled = true) {
  return {
    ready: Boolean(snapshot && enabled),
    observations: new Map(snapshot && enabled ? snapshot.observations : []),
    period: snapshot?.period,
    sourceProfiles: snapshot?.sourceProfiles ?? {},
    coverage: snapshot?.coverage ?? {},
    localOnly: snapshot?.localOnly === true,
    metric,
    color,
  };
}

const isSubdivision = (area) =>
  Boolean(
    area?.properties.iso_3166_2 ||
    (area?.properties.adm0_a3 &&
      typeof area.id === "string" &&
      /^(US|CA|MX)-/.test(area.id)),
  );
const reportedValue = (row) => (row?.status === "reported" ? row.value : null);
const periodLabel = (period) =>
  period
    ? formatDateRange(period.start, period.end)
    : "Reporting month unavailable";
const zeroNote =
  "A source-reported zero does not establish absence of transmission.";

export function buildMeaslesView({ data, details, selectedRegion }) {
  // Never assign a national observation to an individual region.
  const getObservation = (area) =>
    area && !isSubdivision(area)
      ? data.observations.get(countryCodeFor(area))
      : undefined;
  const description = (area, row) => {
    if (isSubdivision(area))
      return "No subnational measles report connected. Search for the country to see national data, if available.";
    if (!row)
      return "No country observation in the selected month. Earlier reports are not substituted.";
    if (row.status !== "reported")
      return "WHO supplied no usable count for this country in the selected month; this is not zero.";
    return `WHO provisional national report, month of onset: ${periodLabel(row.period)}. ${row.value === 0 ? zeroNote : "Reporting completeness is unknown."}`;
  };
  return createDiseaseView({
    id: MEASLES_VIEW_ID,
    metric,
    data,
    details,
    selectedRegion,
    getObservation,
    geographyMode: COUNTRY_OVERVIEW,
    getValue: reportedValue,
    getAreaColor: (area) => {
      const value = reportedValue(getObservation(area));
      return Number.isFinite(value) ? color(value) : NO_DATA_COLOR;
    },
    getAreaDescription: (area) => {
      const row = getObservation(area);
      return `${area.properties.name}: ${formatValue(reportedValue(row), metric)} — ${description(area, row)}`;
    },
    getExplanation: (row) => description(selectedRegion, row),
    getFreshness: (row) => {
      const profile = row
        ? data.sourceProfiles[row.sourceId]
        : Object.values(data.sourceProfiles)[0];
      return profile
        ? `Provisional WHO snapshot; source data as of ${profile.sourceDataAsOf}, downloaded ${profile.retrievedOn}.`
        : null;
    },
    loadingName: "measles",
    legend: {
      title: metric.name,
      unitLabel: metric.unit,
      metricColor: color,
      maxSuffix: "+",
      reportingNote: `${data.localOnly ? "Private preview. " : ""}${periodLabel(data.period)} (month of onset). National reports; zoom in for unavailable subdivisions. Missing is not zero.`,
    },
    detailProps: {
      data: {
        ...data,
        sourceProfiles: details.data?.sourceProfiles ?? data.sourceProfiles,
      },
      observation: resolveDetail(
        getObservation(selectedRegion),
        details.data?.observations,
      ),
      isSubdivision: isSubdivision(selectedRegion),
    },
  });
}
