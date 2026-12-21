import {
  observationForArea,
  hasPositivity,
  areaColor,
  areaDescription,
  positivityColor,
} from "../influenza.js";
import {
  mexicoAreaColor,
  mexicoAreaDescription,
  mexicoColor,
  hasClassifiedShare,
} from "../mexicoInfluenza.js";
import { metrics } from "../surveillance/catalog.js";
import { createDiseaseView, resolveDetail } from "./diseaseView.js";

export const INFLUENZA_VIEW_ID = "influenza";
export const MEXICO_METRIC = "mexico_classified_share";

export function influenzaDetailKey(mexicoMode, periodEnd) {
  return mexicoMode
    ? periodEnd
      ? `mexicoDetails:${periodEnd}`
      : null
    : "influenzaDetails";
}

export function buildInfluenzaView({
  data,
  mexico,
  details,
  selectedRegion,
  metric,
  onMetricChange,
}) {
  const mexicoMode = metric === MEXICO_METRIC;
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
  const detailedMexico =
    details.data && mexicoMode
      ? {
          ...mexico,
          selectedObservation: resolveDetail(
            mexico.selectedObservation,
            details.data,
          ),
          breakdown: mexico.breakdown.map((row) =>
            resolveDetail(row, details.data),
          ),
        }
      : mexico;

  return createDiseaseView({
    id: INFLUENZA_VIEW_ID,
    metric: mexicoMode
      ? metrics.influenza_confirmed_share_classified_usmer
      : metrics.influenza_test_positivity,
    data: mexicoMode ? mexico : data,
    details,
    selectedRegion,
    getObservation: mexicoMode
      ? (area) => mexico.observations.get(area?.id)
      : getPositivity,
    getValue: (row) =>
      (mexicoMode ? hasClassifiedShare(row) : hasPositivity(row))
        ? row.shared.value
        : null,
    getAreaColor: mexicoMode
      ? (area) => mexicoAreaColor(area, mexico.observations)
      : (area) =>
          areaColor(
            area,
            data.observations,
            data.regionalObservations,
            data.regionalCountries,
          ),
    getAreaDescription: mexicoMode
      ? (area) =>
          mexicoAreaDescription(
            area,
            mexico.observations,
            mexico.source.snapshotDate,
          )
      : (area) =>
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
        : mexicoMode
          ? "The share of confirmed-or-negative USMER cases classified as influenza, for the selected patient setting and onset week. This is not the share of residents infected."
          : `The share of reported surveillance specimens positive for influenza${!isRegionalData && selectedRegion?.properties.adm0_a3 ? `, using national data for ${row.countryName}` : ""}. This is not the share of residents infected.`,
    loadingName: mexicoMode ? "Mexico" : "influenza",
    legend: {
      title: mexicoMode
        ? "Mexico — classified-case share"
        : "Influenza — test positivity",
      unitLabel: "%",
      maxSuffix: "%",
      unavailableLabel: mexicoMode ? "No data / outside Mexico" : "No data",
      metricColor: mexicoMode ? mexicoColor : positivityColor,
    },
    detailProps: {
      metric,
      onMetricChange,
      mexicoMode,
      mexico: detailedMexico,
      data,
      selectedObservation: resolveDetail(selectedObservation, details.data),
      isRegionalData,
      nationalFallback,
    },
  });
}
