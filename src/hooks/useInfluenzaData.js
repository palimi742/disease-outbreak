import { useMemo, useState } from "react";
import influenza from "../data/influenza.json";
import {
  countryCodeFor,
  hasPositivity,
  observationsFor,
} from "../lib/influenza";

const weeks = [...influenza.coverageByWeek].reverse();

// Owns the data filters and derived lookups used by the controls and globe.
export default function useInfluenzaData(selectedDisease, selectedRegion) {
  const [week, setWeek] = useState(
    influenza.window.suggestedWeek ?? influenza.window.latestWeek,
  );
  const [source, setSource] = useState("SENTINEL");
  const enabled = selectedDisease === "Influenza";
  const observations = useMemo(
    () => (enabled ? observationsFor(influenza, week, source) : new Map()),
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
    selectedObservation: observations.get(countryCodeFor(selectedRegion)),
    sourceUrl: influenza.source.url,
  };
}
