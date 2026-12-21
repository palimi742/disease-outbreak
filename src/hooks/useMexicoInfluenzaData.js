import { useMemo, useState } from "react";
import usePeriodCollection from "./usePeriodCollection.js";
import { hasClassifiedShare } from "../lib/mexicoInfluenza.js";
export default function useMexicoInfluenzaData(
  selectedRegion,
  collection,
  enabled = true,
) {
  const [selectedPeriod, setPeriodEnd] = useState(null);
  const [patientSetting, setPatientSetting] = useState("outpatient");
  const resource = usePeriodCollection(collection, enabled, selectedPeriod);
  const weekRows = useMemo(() => resource.rows ?? [], [resource.rows]);
  const observations = useMemo(
    () =>
      new Map(
        weekRows
          .filter((row) => row.patientSetting === patientSetting)
          .map((row) => [row.areaId, row]),
      ),
    [weekRows, patientSetting],
  );
  return {
    ready: resource.ready,
    error: resource.error,
    retry: resource.retry,
    periodEnd: resource.periodEnd,
    detailPath: resource.detailPath,
    setPeriodEnd,
    patientSetting,
    setPatientSetting,
    observations,
    periods: resource.index?.periods ?? [],
    source: resource.index?.source ?? {},
    metricName: resource.index?.metricName,
    selectedObservation: observations.get(selectedRegion?.id),
    breakdown: weekRows.filter(
      (row) =>
        row.areaId === selectedRegion?.id && row.patientSetting !== "pooled",
    ),
    validCount: [...observations.values()].filter(hasClassifiedShare).length,
  };
}
