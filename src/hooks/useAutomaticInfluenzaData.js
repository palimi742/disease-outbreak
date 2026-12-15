import influenza from "../data/surveillance/influenza.json";
import cdc from "../data/surveillance/cdc-influenza.json";
import phac from "../data/surveillance/phac-influenza.json";
import {
  hasPositivity,
  nationalObservationsWithFallback,
} from "../lib/influenza";
import { latestReliablePeriod } from "../lib/latestData";

// Downloaded snapshots are immutable: prepare lookups once, not on every drag.
const week = latestReliablePeriod(
  influenza.observations,
  "weekStart",
  hasPositivity,
);
const cdcWeek = latestReliablePeriod(
  cdc.observations,
  "periodEnd",
  hasPositivity,
);
const phacWeek = latestReliablePeriod(
  phac.observations,
  "periodEnd",
  hasPositivity,
);
const national = nationalObservationsWithFallback(influenza, week, "SENTINEL");
const regional = new Map(
  [
    ...cdc.observations.filter(
      (row) => row.periodEnd === cdcWeek && row.areaId,
    ),
    ...phac.observations.filter(
      (row) => row.periodEnd === phacWeek && row.areaId,
    ),
  ].map((row) => [row.areaId, row]),
);
const countries = new Set(["USA", "CAN"]);
const empty = new Map();
const noCountries = new Set();

export default function useAutomaticInfluenzaData(enabled) {
  return {
    enabled,
    week,
    cdcWeek,
    phacWeek,
    observations: enabled ? national : empty,
    regionalObservations: enabled ? regional : empty,
    regionalCountries: enabled ? countries : noCountries,
    sourceUrl: influenza.source.url,
  };
}
