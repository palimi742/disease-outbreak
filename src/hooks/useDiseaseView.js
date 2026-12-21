import { useState } from "react";
import useDataset from "./useDataset.js";
import useAutomaticInfluenzaData from "./useAutomaticInfluenzaData.js";
import useMexicoInfluenzaData from "./useMexicoInfluenzaData.js";
import useDengueData from "./useDengueData.js";
import {
  buildInfluenzaView,
  influenzaDetailKey,
  INFLUENZA_VIEW_ID,
  MEXICO_METRIC,
} from "../lib/views/influenzaView.js";
import { buildDengueView, DENGUE_VIEW_ID } from "../lib/views/dengueView.js";
import { selectDiseaseView } from "../lib/views/diseaseView.js";
import {
  presentInfluenzaDetails,
  presentDengueDetails,
} from "../lib/views/detailPresentation.js";

function useInfluenzaView(enabled, selectedRegion, detailsOpen) {
  const [metric, setMetric] = useState("positivity");
  const mexicoMode = metric === MEXICO_METRIC;
  const data = useAutomaticInfluenzaData(enabled);
  const mexico = useMexicoInfluenzaData(selectedRegion, enabled && mexicoMode);
  const activeData = mexicoMode ? mexico : data;
  const details = useDataset(
    influenzaDetailKey(mexicoMode, mexico.periodEnd),
    enabled && detailsOpen && activeData.ready,
  );
  const view = buildInfluenzaView({
    data,
    mexico,
    details,
    selectedRegion,
    metric,
    onMetricChange: setMetric,
  });
  return {
    ...view,
    details: presentInfluenzaDetails(view.details, selectedRegion),
  };
}

function useDengueView(enabled, selectedRegion, detailsOpen) {
  const dengue = useDengueData(enabled);
  const details = useDataset(
    "dengueDetails",
    enabled && detailsOpen && dengue.ready,
  );
  const view = buildDengueView({ dengue, details, selectedRegion });
  return {
    ...view,
    details: presentDengueDetails(view.details, selectedRegion),
  };
}

// Keep hooks in a fixed order and gate network requests by selected ID. This
// preserves influenza's metric/week/settings when switching to another disease.
// Phase 6.4 will generalize resource registration; never call a hook dynamically.
export default function useDiseaseView(id, selectedRegion, detailsOpen) {
  const influenza = useInfluenzaView(
    id === INFLUENZA_VIEW_ID,
    selectedRegion,
    detailsOpen,
  );
  const dengue = useDengueView(
    id === DENGUE_VIEW_ID,
    selectedRegion,
    detailsOpen,
  );
  return selectDiseaseView(id, [influenza, dengue]);
}
