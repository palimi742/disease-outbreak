import {
  interpolateYlOrRd,
  interpolateBlues,
  interpolateGreens,
  geoOrthographic,
  geoPath,
} from "d3";
import { mapColor } from "./mapColor.js";
import { metrics, formatValue } from "../surveillance/catalog.js";
import { countryCodeFor, NO_DATA_COLOR } from "../influenza.js";
import {
  regions,
  COUNTRY_OVERVIEW,
  US_REGIONAL_OVERVIEW,
  NORTH_AMERICAN_MEASLES_OVERVIEW,
  REGION_ZOOM_SCALE,
} from "../globeAreas.js";
import { formatDateRange } from "../formatDate.js";
import { createDiseaseView, resolveDetail } from "./diseaseView.js";

export const MEASLES_VIEW_ID = "measles";
const nationalMetric = metrics.measles_provisional_reported_cases;
const regionalMetric = metrics.measles_cdc_confirmed_resident_cases;
const ticksFor = (metric) => [0, 10, 100, 500, metric.scale[1]];
const makeColor = (metric, palette) => mapColor(ticksFor(metric), palette);
const nationalColor = makeColor(nationalMetric, interpolateYlOrRd);
const regionalColor = makeColor(regionalMetric, interpolateBlues);
const phacMetric = metrics.measles_phac_confirmed_probable_cases;
const phacColor = makeColor(phacMetric, interpolateGreens);
const countryMetrics = { USA: regionalMetric, CAN: phacMetric };
const countryColors = { USA: regionalColor, CAN: phacColor };
const scopeIncludes = (scope, code) =>
  Boolean(scope && scope.split("+").includes(code));
const usRegions = regions.filter((area) => area.properties.adm0_a3 === "USA");
const canadianRegions = regions.filter(
  (area) => area.properties.adm0_a3 === "CAN",
);

// Add the regional legend only when rendered US subdivisions are visible.
// Check the actual regional geometry, not a coarser national outline.
export function measlesRegionalScope(
  projection,
  width,
  height,
  includeCanada = false,
) {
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
  const visible = (areas) =>
    areas.some((area) => path.bounds(area).flat().every(Number.isFinite));
  const codes = [];
  if (visible(usRegions)) codes.push("USA");
  if (includeCanada && visible(canadianRegions)) codes.push("CAN");
  return codes.join("+") || null;
}

export function measlesMapData(snapshot, enabled = true) {
  const regionalCoverages = {};
  for (const [code, metric] of Object.entries(countryMetrics)) {
    const regional =
      snapshot && enabled ? snapshot.regionalCoverage?.[code] : null;
    if (
      regional?.metricId === metric.id &&
      regional.period?.aggregation === "year_to_date"
    )
      regionalCoverages[code] = regional;
  }
  return {
    ready: Boolean(snapshot && enabled),
    observations: new Map(snapshot && enabled ? snapshot.observations : []),
    regionalObservations: new Map(
      (snapshot && enabled ? (snapshot.regionalObservations ?? []) : []).filter(
        ([id, row]) => {
          const coverage = regionalCoverages[row.countryCode];
          const shapes =
            row.countryCode === "USA" ? usRegions : canadianRegions;
          return (
            coverage &&
            row.areaId === id &&
            id !== "US-NY" &&
            shapes.some((area) => area.id === id) &&
            row.metricId === coverage.metricId &&
            row.sourceId === coverage.sourceId &&
            row.period?.aggregation === "year_to_date" &&
            row.period.start === coverage.period.start &&
            row.period.end === coverage.period.end
          );
        },
      ),
    ),
    regionalCoverage: regionalCoverages.USA ?? null,
    regionalCoverages,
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
  const coverages = data.regionalCoverages ?? {};
  const regionalEnabled = Boolean(coverages.USA || coverages.CAN);
  const activeCountries = Object.keys(coverages).filter((code) =>
    scopeIncludes(regionalScope, code),
  );
  const subdivisionCountry = (area) =>
    isSubdivision(area) ? countryCodeFor(area) : undefined;
  const selectedCountry = selectedRegion
    ? subdivisionCountry(selectedRegion)
    : activeCountries.length === 1
      ? activeCountries[0]
      : undefined;
  const selectedCoverage = coverages[selectedCountry];
  const selectedRegional = Boolean(selectedCoverage);
  const selectedMetric = selectedRegional
    ? countryMetrics[selectedCountry]
    : nationalMetric;
  // Selection is independent of viewport. A selected state retains its own
  // explicitly labeled report after zooming out; a country always uses WHO.
  const getObservation = (area) =>
    isSubdivision(area)
      ? data.regionalObservations?.get(area.id)
      : area
        ? data.observations.get(countryCodeFor(area))
        : undefined;
  const description = (area, row) => {
    if (coverages.USA && isUsSubdivision(area)) {
      if (area.id === "US-NY")
        return "CDC reports New York State excluding NYC and New York City separately. No full-state observation is mapped.";
      if (!row || row.status !== "reported")
        return "No usable CDC jurisdiction report; this is not zero.";
      return `CDC confirmed US-resident cases, 2026 year-to-date through ${row.period.end} (notification cutoff). ${row.value === 0 ? zeroNote : "Preliminary; reporting completeness is unknown."}`;
    }
    if (coverages.CAN && subdivisionCountry(area) === "CAN") {
      if (!row || row.status !== "reported")
        return "No usable PHAC regional report; this is not zero.";
      return `PHAC reported confirmed and probable measles cases, 2026 epidemiological year-to-date through ${row.period.end}. ${row.value === 0 ? zeroNote : "Probable-case reporting is not systematic across jurisdictions."}${area.id === "CA-QC" ? " Quebec includes some temporarily residing individuals." : ""}`;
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
    const code = subdivisionCountry(area);
    return coverages[code] && scopeIncludes(scope, code)
      ? getObservation(area)
      : undefined;
  };
  const sourceId = selectedRegional
    ? selectedCoverage.sourceId
    : Object.keys(data.sourceProfiles).find(
        (id) => !Object.values(coverages).some((c) => c.sourceId === id),
      );
  const regionalLegends = activeCountries.map((code) => ({
    title:
      code === "USA"
        ? "CDC confirmed US-resident measles cases"
        : "PHAC reported confirmed and probable measles cases",
    unitLabel: countryMetrics[code].unit,
    scale: countryMetrics[code].scale,
    ticks: ticksFor(countryMetrics[code]),
    metricColor: countryColors[code],
    maxSuffix: "+",
    reportingNote:
      code === "USA"
        ? `US jurisdictions only; 2026 year-to-date through ${coverages.USA.period.end} (notification cutoff). Not comparable to WHO monthly counts. Source: CDC (freely available at cdc.gov). No CDC, ATSDR, HHS or US government endorsement.`
        : `Canadian provinces and territories; 2026 epidemiological year-to-date through ${coverages.CAN.period.end}. Probable reporting varies; not comparable to WHO or CDC counts. Source: PHAC.`,
  }));
  const view = createDiseaseView({
    id: MEASLES_VIEW_ID,
    metric: nationalMetric,
    data,
    details,
    selectedRegion,
    getObservation,
    geographyMode: coverages.CAN
      ? NORTH_AMERICAN_MEASLES_OVERVIEW
      : coverages.USA
        ? US_REGIONAL_OVERVIEW
        : COUNTRY_OVERVIEW,
    getValue: reportedValue,
    getAreaColor: (area, scope = regionalScope) => {
      const value = reportedValue(rowForMap(area, scope));
      const code = subdivisionCountry(area);
      const areaColor = coverages[code] ? countryColors[code] : nationalColor;
      return Number.isFinite(value) ? areaColor(value) : NO_DATA_COLOR;
    },
    getAreaDescription: (area, scope = regionalScope) => {
      const row = rowForMap(area, scope);
      const code = subdivisionCountry(area);
      const shownMetric = coverages[code]
        ? countryMetrics[code]
        : nationalMetric;
      const hidden =
        coverages[code] && !scopeIncludes(scope, code)
          ? `${code === "USA" ? "CDC" : "PHAC"} regional count available at subdivision zoom.`
          : null;
      return `${area.properties.name}: ${formatValue(reportedValue(row), shownMetric)} — ${hidden ?? description(area, row)}`;
    },
    getExplanation: (row) => description(selectedRegion, row),
    getFreshness: (row) => {
      const profile = data.sourceProfiles[row?.sourceId ?? sourceId];
      return profile
        ? `Provisional ${selectedRegional ? (selectedCountry === "CAN" ? "PHAC" : "CDC") : "WHO"} snapshot; source data as of ${profile.sourceDataAsOf}, downloaded ${profile.retrievedOn}.`
        : null;
    },
    loadingName: "measles",
    legend: {
      title: regionalEnabled
        ? "WHO provisional national measles cases"
        : nationalMetric.name,
      unitLabel: nationalMetric.unit,
      metricColor: nationalColor,
      ticks: ticksFor(nationalMetric),
      maxSuffix: "+",
      reportingNote: `${data.localOnly ? "Private preview. " : ""}${periodLabel(data.period)} (month of onset). ${regionalEnabled ? (activeCountries.length ? "National reports. Missing is not zero." : coverages.CAN ? "National reports; zoom into the US or Canada for separate regional reports. Missing is not zero." : "National reports; zoom into the US for separate CDC reports. Missing is not zero.") : "National reports; zoom in for unavailable subdivisions. Missing is not zero."}`,
      ...(regionalLegends[0] ? { secondary: regionalLegends[0] } : {}),
      ...(regionalLegends[1] ? { tertiary: regionalLegends[1] } : {}),
    },
    detailProps: {
      data: {
        ...data,
        metric: selectedMetric,
        regionalCoverage: selectedCoverage ?? null,
        sourceProfiles: details.data?.sourceProfiles ?? data.sourceProfiles,
      },
      observation: resolveDetail(
        getObservation(selectedRegion),
        details.data?.observations,
      ),
      isSubdivision: isSubdivision(selectedRegion),
      isRegional: selectedRegional,
      regionalCountry: selectedRegional ? selectedCountry : null,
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
      getRegionalScope: regionalEnabled
        ? (projection, width, height) =>
            measlesRegionalScope(
              projection,
              width,
              height,
              Boolean(coverages.CAN),
            )
        : undefined,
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
