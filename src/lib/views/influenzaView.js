import {
  observationForArea,
  hasPositivity,
  areaColor,
  areaDescription,
  positivityColor,
} from "../influenza.js";
import { metrics } from "../surveillance/catalog.js";
import {
  createDiseaseView,
  detailLoadState,
  resolveDetail,
} from "./diseaseView.js";

export const INFLUENZA_VIEW_ID = "influenza";

export function isMexicoState(area) {
  return area?.properties.adm0_a3 === "MEX";
}

function buildMexicoReport(mexico, details) {
  return {
    data: {
      ...mexico,
      selectedObservation: resolveDetail(
        mexico.selectedObservation,
        details.data,
      ),
      breakdown: mexico.breakdown.map((row) =>
        resolveDetail(row, details.data),
      ),
    },
    loadState: detailLoadState(mexico, details),
  };
}

export function buildInfluenzaView({
  data,
  mexico,
  mexicoDetails,
  details,
  selectedRegion,
}) {
  const getPositivity = (area) =>
    observationForArea(
      area,
      data.observations,
      data.regionalObservations,
      data.regionalCountries,
    );
  const selectedObservation = getPositivity(selectedRegion);
  const isRegionalData = selectedObservation?.areaId != null;
  const nationalFallback =
    data.regionalCountries.has(selectedRegion?.properties.adm0_a3) &&
    !isRegionalData;

  return createDiseaseView({
    id: INFLUENZA_VIEW_ID,
    metric: metrics.influenza_test_positivity,
    data,
    details,
    selectedRegion,
    getObservation: getPositivity,
    getValue: (row) => (hasPositivity(row) ? row.shared.value : null),
    getAreaColor: (area) =>
      areaColor(
        area,
        data.observations,
        data.regionalObservations,
        data.regionalCountries,
      ),
    getAreaDescription: (area) =>
      areaDescription(
        area,
        data.observations,
        true,
        data.regionalObservations,
        data.regionalCountries,
      ),
    getExplanation: (row, value) =>
      value === null
        ? null
        : `The share of reported surveillance specimens positive for influenza${!isRegionalData && selectedRegion?.properties.adm0_a3 ? `, using national data for ${row.countryName}` : ""}. This is not the share of residents infected.`,
    loadingName: "influenza",
    legend: {
      title: "Influenza — test positivity",
      unitLabel: "%",
      maxSuffix: "%",
      unavailableLabel: "No data",
      metricColor: positivityColor,
      ticks: [0, 1, 10, 40, 100],
    },
    detailProps: {
      data,
      selectedObservation: resolveDetail(selectedObservation, details.data),
      isRegionalData,
      nationalFallback,
      mexicoReport:
        mexico && isMexicoState(selectedRegion)
          ? buildMexicoReport(mexico, mexicoDetails)
          : null,
    },
  });
}
