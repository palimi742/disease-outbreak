import { withSharedInfluenza } from "../lib/surveillance/influenzaAdapters.js";
import { useMemo, useState } from "react";
import influenzaSnapshot from "../data/surveillance/influenza.json";
import {
  hasPositivity,
  nationalObservationsWithFallback,
} from "../lib/influenza";

const influenza = withSharedInfluenza(influenzaSnapshot, "who");

const weeks = [...influenza.coverageByWeek].reverse();

// Owns the data filters and derived lookups used by the controls and globe.
export default function useInfluenzaData(selectedDisease) {
  const [week, setWeek] = useState(
    influenza.window.suggestedWeek ?? influenza.window.latestWeek,
  );
  const [source, setSource] = useState("SENTINEL");
  const enabled = selectedDisease === "Influenza";
  const observations = useMemo(
    () =>
      enabled
        ? nationalObservationsWithFallback(influenza, week, source)
        : new Map(),
    [enabled, week, source],
  );
  return {
    enabled,
    weeks,
    week,
    setWeek,
    source,
    setSource,
    observations,
    validCount: [...observations.values()].filter(hasPositivity).length,
    fallbackCount: [...observations.values()].filter(
      (row) => hasPositivity(row) && row.fallbackReason,
    ).length,
    sourceUrl: influenza.source.url,
  };
}
