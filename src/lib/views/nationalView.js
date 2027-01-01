import { mapColor } from "./mapColor.js";
import {
  nationalMetricIds,
  nationalTicks,
} from "../surveillance/nationalCatalog.js";
import {
  geoOrthographic,
  geoPath,
  interpolateYlOrRd,
  interpolateBlues,
  interpolatePurples,
  interpolateYlGn,
  interpolatePuBuGn,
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
    hasUsAverage: [...observations].some(
      ([code, row]) => /^US-[A-Z]{2}$/.test(code) && row.status === "reported",
    ),
    hasMexicoCounts: [...observations].some(
      ([code, row]) =>
        code.startsWith("MX-") && row.metricId === "rsv_cumulative_detections",
    ),
    observations,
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
  const ticks = nationalTicks[disease.id];
  const color = mapColor(
    ticks,
    disease.id === "rsv" ? interpolateBlues : interpolateYlOrRd,
  );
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
  const metricFor = (row) =>
    metrics[row?.metricId] ??
    (disease.id === "rsv" && /^US-[A-Z]{2}$/.test(row?.detailId)
      ? metrics.rsv_reported_three_week_positivity
      : metric);
  const selected = getObservation(selectedRegion);
  const selectedMetric = metricFor(selected);
  const observation = details.data?.observations?.[selected?.detailId];
  const regionalNote = data.regionalNote;
  const mexico = Boolean(
    regionalNote &&
    (metric.unit === "detections" ||
      (disease.id === "rsv" && data.hasMexicoCounts)),
  );
  const combined =
    data.observations.get("USA")?.metricId === "rv_ev_weekly_detections";
  const combinedTicks = [0, 100, 400, 1000, 5000];
  const combinedColor = mapColor(combinedTicks, interpolatePurples);
  const mexicoTicks = combined
    ? [0, 20, 60, 200, 1500]
    : disease.id === "rsv"
      ? [0, 10, 50, 200, 1500]
      : disease.id === "bocavirus"
        ? [0, 2, 5, 20, 70]
        : [0, 3, 10, 40, 400];
  const mexicoColor = mapColor(
    mexicoTicks,
    disease.id === "rsv" ? interpolateYlOrRd : interpolateBlues,
  );
  const special = new Map();
  const extraLegends = [];
  for (const code of ["KOR", "HKG"]) {
    const row = data.observations.get(code);
    const sentinel = row?.metricId === "sentinel_detection_percent";
    if (!sentinel && !row?.metricId?.endsWith("_notifications")) continue;
    const ticks = sentinel ? [0, 0.5, 2, 10, 30] : [0, 1, 5, 20, 50];
    const metricColor = mapColor(
      ticks,
      code === "KOR" ? interpolateYlGn : interpolatePuBuGn,
    );
    special.set(row, metricColor);
    extraLegends.push({
      title: sentinel
        ? "South Korea sentinel detection rate"
        : code === "KOR"
          ? "South Korea weekly notifications"
          : "Hong Kong notifications",
      unitLabel: metricFor(row).unit,
      scale: metricFor(row).scale,
      metricColor,
      ticks,
      maxSuffix: "+",
      reportingNote: label(row),
    });
  }
  const suppressedColor =
    data.observations.get("CA-YT")?.status === "suppressed"
      ? "#bd9ade"
      : undefined;
  const usAverage = disease.id === "rsv" && data.hasUsAverage;
  const averageColor = mapColor(ticks, interpolatePurples);
  if (usAverage)
    extraLegends.push({
      title: "US state RSV three-week positivity",
      unitLabel: "percent",
      ticks,
      scale: metric.scale,
      metricColor: averageColor,
      maxSuffix: "+",
    });
  const view = createDiseaseView({
    id: disease.id,
    metric,
    data,
    details,
    selectedRegion,
    selectionMetric: selectedMetric,
    getObservation,
    getValue,
    getAreaColor(area) {
      const row = getObservation(area);
      if (row?.status === "suppressed") return suppressedColor;
      const value = getValue(row);
      if (value === null) return NO_DATA_COLOR;
      if (usAverage && area.id?.startsWith("US-")) return averageColor(value);
      if (special.has(row)) return special.get(row)(value);
      if (row?.metricId === "rv_ev_weekly_detections")
        return combinedColor(value);
      return mexico && area.id?.startsWith("MX-")
        ? mexicoColor(value)
        : color(value);
    },
    getAreaDescription: (area) =>
      [
        area.properties.name,
        getObservation(area)?.status === "suppressed"
          ? "Suppressed"
          : formatValue(
              getValue(getObservation(area)),
              metricFor(getObservation(area)),
            ),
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
      extraLegends,
      suppressedColor,
      tertiary: combined
        ? {
            title: "US weekly rhinovirus/enterovirus",
            unitLabel: "detections",
            metricColor: combinedColor,
            ticks: combinedTicks,
            scale: metrics.rv_ev_weekly_detections.scale,
            maxSuffix: "+",
          }
        : undefined,
      title:
        disease.id === "rsv"
          ? "Weekly RSV positivity"
          : combined
            ? "Weekly rhinovirus only"
            : mexico
              ? "Weekly laboratory detections"
              : metric.name,
      secondary:
        mexico && regionalScope === "MEX"
          ? {
              title: combined
                ? "Mexico rhinovirus/enterovirus"
                : disease.id === "rsv"
                  ? "Mexico RSV by state"
                  : "Mexico by state",
              unitLabel: "detections",
              scale: [0, mexicoTicks.at(-1)],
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
          ? disease.id === "rsv"
            ? "Weekly positivity except US state three-week averages."
            : "Weekly counts vary by reporting period and testing setting."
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
      metric: selectedMetric,
      regionalNote,
      period: label(selected),
      source: observation?.source ?? (selected ? details.data?.source : null),
      observation,
    },
  });
  if (selected?.status === "suppressed")
    view.selection.formattedValue = "Suppressed";
  view.searchAreas = data.geographyMode?.searchAreas ?? atlas?.worldSearchAreas;
  view.coverage = data.geographyMode?.coverage;
  view.reported = data.geographyMode?.reported;
  if (mexico) view.globe.getRegionalScope = mexicanScope;
  return view;
}
