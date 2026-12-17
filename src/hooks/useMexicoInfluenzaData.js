import { useMemo, useState } from "react";
import useDataset from "./useDataset.js";
import { hasClassifiedShare } from "../lib/mexicoInfluenza.js";
export default function useMexicoInfluenzaData(selectedRegion, enabled = true) {
  const catalog = useDataset("mexicoCatalog", enabled);
  const [selectedPeriod, setPeriodEnd] = useState(null);
  const [patientSetting, setPatientSetting] = useState("outpatient");
  const periodEnd = selectedPeriod ?? catalog.data?.defaultPeriodEnd;
  const resource = useDataset(
    periodEnd ? `mexico:${periodEnd}` : null,
    enabled && Boolean(catalog.data),
  );
  const weekRows = useMemo(() => resource.data ?? [], [resource.data]);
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
    ready: Boolean(catalog.data && resource.data),
    error: catalog.error ?? resource.error,
    retry: catalog.error ? catalog.retry : resource.retry,
    periodEnd,
    setPeriodEnd,
    patientSetting,
    setPatientSetting,
    observations,
    periods: catalog.data?.periods ?? [],
    source: catalog.data?.source ?? {},
    metricName: catalog.data?.metricName,
    selectedObservation: observations.get(selectedRegion?.id),
    breakdown: weekRows.filter(
      (row) =>
        row.areaId === selectedRegion?.id && row.patientSetting !== "pooled",
    ),
    validCount: [...observations.values()].filter(hasClassifiedShare).length,
  };
}
