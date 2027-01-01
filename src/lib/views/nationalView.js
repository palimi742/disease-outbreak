import {
  nationalMetricIds,
  weeklyDetectionTicks,
} from "../surveillance/nationalCatalog.js";
import {
  geoOrthographic,
  geoPath,
  scaleSequential,
  scaleLinear,
  interpolateYlOrRd,
  interpolateBlues,
} from "d3";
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

export const atlas =
  import.meta.env != null ? await import("../worldRegions.js") : null;
const mexicanStates = regions.filter(
  (area) => area.properties.adm0_a3 === "MEX",
);
function mexicanScope(projection, width, height) {
  if (projection.scale() < REGION_ZOOM_SCALE) return null;
  const path = geoPath(
    geoOrthographic()
      .scale(projection.scale())
      .translate(projection.translate())
      .rotate(projection.rotate())
      .clipExtent([
        [0, 0],
        [width, height],
      ]),
  );
  return mexicanStates.some((area) =>
    path.bounds(area).flat().every(Number.isFinite),
  )
    ? "MEX"
    : null;
}
const regionIds = new Set(regions.map((area) => area.id));
export const nationalMetrics = Object.fromEntries(
  Object.entries(nationalMetricIds).map(([id, key]) => [id, metrics[key]]),
);
export function nationalMapData(snapshot, enabled) {
  const observations = new Map(snapshot?.observations);
  return {
    geographyMode: atlas?.worldMode(observations),
    ready: Boolean(enabled && snapshot),
    period: snapshot?.period,
    regionalNote: snapshot?.regionalNote,
    localOnly: snapshot?.localOnly === true,
    reports:
      snapshot?.observations.filter(([, row]) => row.status === "reported")
        .length ?? 0,
    observations,
  };
}
function detectionColor(ticks, palette) {
  const fraction = scaleLinear()
    .domain(ticks)
    .range(ticks.map((_, i) => i / (ticks.length - 1)))
    .clamp(true);
  return (value) => palette(fraction(value));
}
export function buildNationalView(
  disease,
  data,
  details,
  selectedRegion,
  regionalScope,
) {
  const metric = nationalMetrics[disease.id];
  const ticks = weeklyDetectionTicks[disease.id];
  const color = ticks
    ? detectionColor(ticks, interpolateYlOrRd)
    : scaleSequential(
        disease.id === "rsv" ? interpolateBlues : interpolateYlOrRd,
      )
        .domain(metric.scale)
        .clamp(true);
  const period = data.period
    ? formatDateRange(data.period.start, data.period.end)
    : "";
  const getObservation = (area) =>
    area?.properties?.worldRegion ||
    regionIds.has(area?.id) ||
    area?.properties?.iso_3166_2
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
  const mexico = regionalNote && metric.unit === "detections";
  const mexicoTicks = ticks ? [0, 3, 10, 40, 400] : undefined;
  const mexicoColor = mexicoTicks
    ? detectionColor(mexicoTicks, interpolateBlues)
    : scaleSequential(interpolateBlues).domain([0, 50]).clamp(true);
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
      return mexico && area.id?.startsWith("MX-")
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
    geographyMode:
      data.geographyMode ??
      (!regionalNote
        ? NATIONAL_ONLY
        : disease.id === "west_nile"
          ? US_CANADA_OVERVIEW
          : MEXICO_OVERVIEW),
    getExplanation: (row) =>
      getValue(row) === null
        ? selectedRegion?.id === "CA-YT" && disease.id === "mpox"
          ? "PHAC suppressed the Yukon count."
          : data.geographyMode?.split.has(String(selectedRegion?.id))
            ? "Regional reports are available. Zoom in or search for a subdivision."
            : "No usable report for this selection."
        : (row.definition ?? metric.definition),
    getFreshness: label,
    loadingName: disease.name,
    legend: {
      title: mexico ? "Weekly laboratory detections" : metric.name,
      secondary:
        mexico && regionalScope === "MEX"
          ? {
              title: "Mexico by state",
              unitLabel: metric.unit,
              scale: mexicoTicks
                ? [0, mexicoTicks.at(-1)]
                : mexicoColor.domain(),
              ticks: mexicoTicks,
              metricColor: mexicoColor,
              maxSuffix: "+",
              reportingNote:
                "Cumulative PCR detections, Jan 1 to Dec 13, 2026.",
            }
          : undefined,
      unitLabel: metric.unit,
      metricColor: color,
      ticks,
      maxSuffix: "+",
      reportingNote:
        (mexico && regionalScope === "MEX"
          ? "Weekly counts vary by reporting period and testing setting."
          : regionalNote) ??
        (data.ready && !period
          ? data.reports +
            " locations. Latest usable 2026 report per country. " +
            (disease.id === "rubella"
              ? "Months vary."
              : "Weeks and surveillance settings vary.")
          : period
            ? (data.localOnly ? "Local preview. " : "") +
              period +
              ". " +
              (metric.coverage ?? "National reports only.")
            : data.localOnly
              ? "Local preview"
              : "Reported surveillance data"),
    },
    detailProps: {
      metric,
      regionalNote,
      period: label(selected),
      source: observation?.source ?? (selected ? details.data?.source : null),
      observation,
    },
  });
  view.searchAreas = data.geographyMode?.searchAreas ?? atlas?.worldSearchAreas;
  view.coverage = data.geographyMode?.coverage;
  view.reported = data.geographyMode?.reported;
  if (mexico) view.globe.getRegionalScope = mexicanScope;
  return view;
}
