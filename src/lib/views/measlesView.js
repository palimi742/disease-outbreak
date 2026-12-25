import {
  scaleSequential,
  interpolateYlOrRd,
  interpolateBlues,
  geoOrthographic,
  geoPath,
} from "d3";
import { metrics, formatValue } from "../surveillance/catalog.js";
import { countryCodeFor, NO_DATA_COLOR } from "../influenza.js";
import {
  regions,
  COUNTRY_OVERVIEW,
  US_REGIONAL_OVERVIEW,
  REGION_ZOOM_SCALE,
} from "../globeAreas.js";
import { formatDateRange } from "../formatDate.js";
import { createDiseaseView, resolveDetail } from "./diseaseView.js";

export const MEASLES_VIEW_ID = "measles";
const nationalMetric = metrics.measles_provisional_reported_cases;
const regionalMetric = metrics.measles_cdc_confirmed_resident_cases;
const makeColor = (metric, palette) =>
  scaleSequential(palette).domain(metric.scale).clamp(true);
const nationalColor = makeColor(nationalMetric, interpolateYlOrRd);
const regionalColor = makeColor(regionalMetric, interpolateBlues);
const usRegions = regions.filter((area) => area.properties.adm0_a3 === "USA");

// Add the regional legend only when rendered US subdivisions are visible.
// Check the actual regional geometry, not a coarser national outline.
export function measlesRegionalScope(projection, width, height) {
  if (projection.scale() < REGION_ZOOM_SCALE) return null;
  const clipped = geoOrthographic()
    .scale(projection.scale())
    .translate(projection.translate())
    .rotate(projection.rotate())
    .clipExtent([
      [0, 0],
      [width, height],
    ]);
  const path = geoPath(clipped);
  return usRegions.some((area) =>
    path.bounds(area).flat().every(Number.isFinite),
  )
    ? "USA"
    : null;
}

export function measlesMapData(snapshot, enabled = true) {
  const regional = snapshot && enabled ? snapshot.regionalCoverage?.USA : null;
  const regionalCoverage =
    regional?.metricId === regionalMetric.id &&
    regional.period?.aggregation === "year_to_date"
      ? regional
      : null;
  return {
    ready: Boolean(snapshot && enabled),
    observations: new Map(snapshot && enabled ? snapshot.observations : []),
    // Unmapped NY jurisdiction rows are preserved for source details, never
    // indexed as a polygon (even if the reporting jurisdiction is named NY).
    regionalObservations: new Map(
      regionalCoverage
        ? (snapshot.regionalObservations ?? []).filter(
            ([id, row]) =>
              row.areaId === id &&
              /^US-[A-Z]{2}$/.test(id) &&
              id !== "US-NY" &&
              row.countryCode === "USA" &&
              row.metricId === regionalMetric.id &&
              row.sourceId === regionalCoverage.sourceId &&
              row.period?.aggregation === "year_to_date" &&
              row.period.start === regionalCoverage.period.start &&
              row.period.end === regionalCoverage.period.end,
          )
        : [],
    ),
    regionalCoverage,
    period: snapshot?.period,
    sourceProfiles: snapshot?.sourceProfiles ?? {},
    coverage: snapshot?.coverage ?? {},
    localOnly: snapshot?.localOnly === true,
    metric: nationalMetric,
    color: nationalColor,
  };
}

const isSubdivision = (area) =>
  Boolean(
    area?.properties.iso_3166_2 ||
    (area?.properties.adm0_a3 &&
      typeof area.id === "string" &&
      /^(US|CA|MX)-/.test(area.id)),
  );
const isUsSubdivision = (area) =>
  isSubdivision(area) && countryCodeFor(area) === "USA";
const reportedValue = (row) => (row?.status === "reported" ? row.value : null);
const periodLabel = (period) =>
  period
    ? formatDateRange(period.start, period.end)
    : "Reporting period unavailable";
const zeroNote =
  "A source-reported zero does not establish absence of transmission.";

export function buildMeaslesView({
  data,
  details,
  selectedRegion,
  regionalScope = null,
}) {
  const regionalEnabled = Boolean(data.regionalCoverage);
  const activeRegional = regionalEnabled && regionalScope === "USA";

  const selectedRegional =
    regionalEnabled &&
    (selectedRegion ? isUsSubdivision(selectedRegion) : activeRegional);
  const selectedMetric = selectedRegional ? regionalMetric : nationalMetric;
  // Selection is independent of viewport. A selected state retains its own
  // explicitly labeled report after zooming out; a country always uses WHO.
  const getObservation = (area) =>
    isSubdivision(area)
      ? data.regionalObservations?.get(area.id)
      : area
        ? data.observations.get(countryCodeFor(area))
        : undefined;
  const description = (area, row) => {
    if (regionalEnabled && isUsSubdivision(area)) {
      if (area.id === "US-NY")
        return "CDC reports New York State excluding NYC and New York City separately. No full-state observation is mapped.";
      if (!row || row.status !== "reported")
        return "No usable CDC jurisdiction report; this is not zero.";
      return `CDC confirmed US-resident cases, 2026 year-to-date through ${row.period.end} (notification cutoff). ${row.value === 0 ? zeroNote : "Preliminary; reporting completeness is unknown."}`;
    }
    if (isSubdivision(area))
      return "No subnational measles report connected. Search for the country to see national data, if available.";
    if (!row)
      return "No country observation in the selected month. Earlier reports are not substituted.";
    if (row.status !== "reported")
      return "WHO supplied no usable count for this country in the selected month; this is not zero.";
    return `WHO provisional national report, month of onset: ${periodLabel(row.period)}. ${row.value === 0 ? zeroNote : "Reporting completeness is unknown."}`;
  };

  const rowForMap = (area, scope) => {
    if (!isSubdivision(area)) return getObservation(area);
    return regionalEnabled && scope === "USA" && isUsSubdivision(area)
      ? getObservation(area)
      : undefined;
  };
  const sourceId = selectedRegional
    ? data.regionalCoverage.sourceId
    : Object.keys(data.sourceProfiles).find(
        (id) => id !== data.regionalCoverage?.sourceId,
      );
  const view = createDiseaseView({
    id: MEASLES_VIEW_ID,
    metric: nationalMetric,
    data,
    details,
    selectedRegion,
    getObservation,
    geographyMode: regionalEnabled ? US_REGIONAL_OVERVIEW : COUNTRY_OVERVIEW,
    getValue: reportedValue,
    getAreaColor: (area, scope = regionalScope) => {
      const value = reportedValue(rowForMap(area, scope));
      const areaColor =
        regionalEnabled && isUsSubdivision(area)
          ? regionalColor
          : nationalColor;
      return Number.isFinite(value) ? areaColor(value) : NO_DATA_COLOR;
    },
    getAreaDescription: (area, scope = regionalScope) => {
      const row = rowForMap(area, scope);
      const shownMetric =
        regionalEnabled && isUsSubdivision(area)
          ? regionalMetric
          : nationalMetric;
      const hidden =
        regionalEnabled && isUsSubdivision(area) && scope !== "USA"
          ? "CDC regional count available at US subdivision zoom."
          : null;
      return `${area.properties.name}: ${formatValue(reportedValue(row), shownMetric)} — ${hidden ?? description(area, row)}`;
    },
    getExplanation: (row) => description(selectedRegion, row),
    getFreshness: (row) => {
      const profile = data.sourceProfiles[row?.sourceId ?? sourceId];
      return profile
        ? `Provisional ${selectedRegional ? "CDC" : "WHO"} snapshot; source data as of ${profile.sourceDataAsOf}, downloaded ${profile.retrievedOn}.`
        : null;
    },
    loadingName: "measles",
    legend: {
      title: regionalEnabled
        ? "WHO provisional national measles cases"
        : nationalMetric.name,
      unitLabel: nationalMetric.unit,
      metricColor: nationalColor,
      maxSuffix: "+",
      reportingNote: `${data.localOnly ? "Private preview. " : ""}${periodLabel(data.period)} (month of onset). ${regionalEnabled ? (activeRegional ? "National reports. Missing is not zero." : "National reports; zoom into the US for separate CDC reports. Missing is not zero.") : "National reports; zoom in for unavailable subdivisions. Missing is not zero."}`,
      ...(activeRegional
        ? {
            secondary: {
              title: "CDC confirmed US-resident measles cases",
              unitLabel: regionalMetric.unit,
              scale: regionalMetric.scale,
              metricColor: regionalColor,
              maxSuffix: "+",
              reportingNote: `US jurisdictions only; 2026 year-to-date through ${data.regionalCoverage.period.end} (notification cutoff). Not comparable to WHO monthly counts. Source: CDC (freely available at cdc.gov). No CDC, ATSDR, HHS or US government endorsement.`,
            },
          }
        : {}),
    },
    detailProps: {
      data: {
        ...data,
        metric: selectedMetric,
        sourceProfiles: details.data?.sourceProfiles ?? data.sourceProfiles,
      },
      observation: resolveDetail(
        getObservation(selectedRegion),
        details.data?.observations,
      ),
      isSubdivision: isSubdivision(selectedRegion),
      isRegional: selectedRegional,
      sourceId,
      unmappedNewYorkDetails:
        selectedRegion?.id === "US-NY" && selectedRegional
          ? [
              "regional:cdc-measles:ny-excluding-nyc",
              "regional:cdc-measles:nyc",
            ]
              .map((id) => details.data?.observations?.[id])
              .filter(Boolean)
          : [],
    },
  });
  return {
    ...view,
    globe: {
      ...view.globe,
      getRegionalScope: regionalEnabled ? measlesRegionalScope : undefined,
    },
    // Both metrics are cases, but keep the selection's own metric explicit.
    selection: {
      ...view.selection,
      formattedValue: data.ready
        ? formatValue(view.selection.value, selectedMetric)
        : view.selection.formattedValue,
    },
  };
}
