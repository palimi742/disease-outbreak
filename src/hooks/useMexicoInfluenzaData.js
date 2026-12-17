import { withSharedInfluenza } from "../lib/surveillance/influenzaAdapters.js";
import { useMemo, useState } from "react";
import datasetSnapshot from "../data/surveillance/mexico-influenza.json";
import { hasClassifiedShare } from "../lib/mexicoInfluenza";

const dataset = withSharedInfluenza(datasetSnapshot, "mexico");

export default function useMexicoInfluenzaData(selectedRegion) {
  const [periodEnd, setPeriodEnd] = useState(dataset.defaultPeriodEnd);
  const [patientSetting, setPatientSetting] = useState("outpatient");
  const weekRows = useMemo(
    () => dataset.observations.filter((row) => row.periodEnd === periodEnd),
    [periodEnd],
  );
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
    periodEnd,
    setPeriodEnd,
    patientSetting,
    setPatientSetting,
    observations,
    periods: dataset.periods,
    source: dataset.source,
    metricName: dataset.metricName,
    selectedObservation: observations.get(selectedRegion?.id),
    breakdown: weekRows.filter(
      (row) =>
        row.areaId === selectedRegion?.id && row.patientSetting !== "pooled",
    ),
    validCount: [...observations.values()].filter(hasClassifiedShare).length,
  };
}
