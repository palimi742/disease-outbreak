import { useMemo, useState } from "react";
import { hasPositivity } from "../lib/influenza";

// Shared filter behavior; CDC and PHAC retain independent reporting periods.
export default function useRegionalInfluenzaData(dataset, influenzaEnabled) {
  const [showRegions, setShowRegions] = useState(true);
  const [periodEnd, setPeriodEnd] = useState(dataset.periods.at(-1).periodEnd);
  const observations = useMemo(
    () =>
      new Map(
        dataset.observations
          .filter((row) => row.periodEnd === periodEnd && row.areaId)
          .map((row) => [row.areaId, row]),
      ),
    [dataset, periodEnd],
  );
  return {
    enabled: influenzaEnabled && showRegions,
    showRegions,
    setShowRegions,
    periodEnd,
    setPeriodEnd,
    periods: dataset.periods,
    observations,
    validCount: [...observations.values()].filter(hasPositivity).length,
  };
}
