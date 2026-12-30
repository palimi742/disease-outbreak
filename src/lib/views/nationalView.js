import { nationalMetricIds } from "../surveillance/nationalCatalog.js";
import { scaleSequential, interpolateYlOrRd, interpolateBlues } from "d3";
import { createDiseaseView } from "./diseaseView.js";
import { metrics, formatValue } from "../surveillance/catalog.js";
import { countryCodeFor, NO_DATA_COLOR } from "../influenza.js";
import {
  NATIONAL_ONLY,
  REGION_ZOOM_SCALE,
  US_CANADA_OVERVIEW,
  MEXICO_OVERVIEW,
  regions,
} from "../globeAreas.js";
import { formatDateRange } from "../formatDate.js";

const regionIds = new Set(regions.map((area) => area.id));
export const nationalMetrics = Object.fromEntries(
  Object.entries(nationalMetricIds).map(([id, key]) => [id, metrics[key]]),
);
export function nationalMapData(snapshot, enabled) {
  return {
    ready: Boolean(enabled && snapshot),
    period: snapshot?.period,
    regionalNote: snapshot?.regionalNote,
    reports:
      snapshot?.observations.filter(([, row]) => row.status === "reported")
        .length ?? 0,
    observations: new Map(snapshot?.observations),
  };
}
export function buildNationalView(
  disease,
  data,
  details,
  selectedRegion,
  regionalScope,
) {
  const metric = nationalMetrics[disease.id];
  const color = scaleSequential(
    disease.id === "rsv" ? interpolateBlues : interpolateYlOrRd,
  )
    .domain(metric.scale)
    .clamp(true);
  const period = data.period
    ? formatDateRange(data.period.start, data.period.end)
    : "";
  const getObservation = (area) =>
    regionIds.has(area?.id) || area?.properties?.iso_3166_2
      ? (data.observations.get(area.id) ?? null)
      : (data.observations.get(countryCodeFor(area)) ?? null);
  const label = (row) => {
    if (!row) return period;
    const range = formatDateRange(row.period.start, row.period.end);
    const setting = {
      SENTINEL: "Sentinel",
      NONSENTINEL: "Non-sentinel",
      NOTDEFINED: "Setting unspecified",
    }[row.sourceDetails?.ORIGIN_SOURCE];
    return setting ? range + " — " + setting : range;
  };
  const getValue = (row) => (row?.status === "reported" ? row.value : null);
  const selected = getObservation(selectedRegion);
  const observation = details.data?.observations?.[selected?.detailId];
  const regionalNote = data.regionalNote;
  const mexico = regionalNote && disease.id !== "west_nile";
  const mexicoColor = scaleSequential(interpolateBlues)
    .domain([0, 50])
    .clamp(true);
  const view = createDiseaseView({
    id: disease.id,
    metric,
    data,
    details,
    selectedRegion,
    getObservation,
    getValue,
    getAreaColor(area) {
      const value = getValue(getObservation(area));
      if (value === null) return NO_DATA_COLOR;
      return mexico && regionIds.has(area.id)
        ? mexicoColor(value)
        : color(value);
    },
    getAreaDescription: (area) =>
      [
        area.properties.name,
        formatValue(getValue(getObservation(area)), metric),
        label(getObservation(area)),
      ]
        .filter(Boolean)
        .join(" — "),
    geographyMode: !regionalNote
      ? NATIONAL_ONLY
      : disease.id === "west_nile"
        ? US_CANADA_OVERVIEW
        : MEXICO_OVERVIEW,
    getExplanation: (row) =>
      getValue(row) === null
        ? "No usable report for this selection."
        : (row.definition ?? metric.definition),
    getFreshness: label,
    loadingName: disease.name,
    legend: {
      title: mexico ? "WHO weekly national detections" : metric.name,
      secondary:
        mexico && regionalScope === "MEX"
          ? {
              title: "Mexico by state",
              unitLabel: metric.unit,
              scale: mexicoColor.domain(),
              metricColor: mexicoColor,
              maxSuffix: "+",
              reportingNote:
                "Cumulative PCR detections, Jan 1 to Dec 13, 2026.",
            }
          : undefined,
      unitLabel: metric.unit,
      metricColor: color,
      maxSuffix: "+",
      reportingNote:
        (mexico && regionalScope === "MEX"
          ? "Weeks and testing settings vary by country."
          : regionalNote) ??
        (data.ready && !period
          ? data.reports +
            " locations. Latest usable 2026 report per country. " +
            (disease.id === "rubella"
              ? "Months vary."
              : "Weeks and surveillance settings vary.")
          : period
            ? "Local preview. " +
              period +
              ". " +
              (metric.coverage ?? "National reports only.")
            : "Local preview"),
    },
    detailProps: {
      metric,
      regionalNote,
      period: label(selected),
      source: observation?.source ?? (selected ? details.data?.source : null),
      observation,
    },
  });
  if (mexico)
    view.globe.getRegionalScope = (projection) =>
      projection.scale() >= REGION_ZOOM_SCALE ? "MEX" : null;
  return view;
}
