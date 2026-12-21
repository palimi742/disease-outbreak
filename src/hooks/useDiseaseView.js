import { useState } from "react";
import useDataset from "./useDataset.js";
import useMapData from "./useMapData.js";
import { influenzaMapData, dengueMapData } from "../lib/mapSnapshots.js";
import useMexicoInfluenzaData from "./useMexicoInfluenzaData.js";
import {
  buildInfluenzaView,
  INFLUENZA_VIEW_ID,
  MEXICO_METRIC,
} from "../lib/views/influenzaView.js";
import { buildDengueView, DENGUE_VIEW_ID } from "../lib/views/dengueView.js";
import { selectDiseaseView } from "../lib/views/diseaseView.js";
import {
  presentInfluenzaDetails,
  presentDengueDetails,
} from "../lib/views/detailPresentation.js";

function useInfluenzaView(disease, selectedRegion, detailsOpen) {
  const enabled = Boolean(disease);
  const [selectedMetric, setMetric] = useState("positivity");
  const collection = disease?.resources.periodCollections.find(
    ({ id }) => id === "mexico",
  );
  const mexicoMode = selectedMetric === MEXICO_METRIC && Boolean(collection);
  const metric = mexicoMode ? MEXICO_METRIC : "positivity";
  const data = useMapData(disease?.resources.map, enabled, influenzaMapData);
  const mexico = useMexicoInfluenzaData(
    selectedRegion,
    collection,
    enabled && mexicoMode,
  );
  const activeData = mexicoMode ? mexico : data;
  const details = useDataset(
    mexicoMode ? mexico.detailPath : disease?.resources.details,
    enabled && detailsOpen && activeData.ready,
  );
  const view = buildInfluenzaView({
    data,
    mexico,
    details,
    selectedRegion,
    metric,
    onMetricChange: setMetric,
    mexicoAvailable: Boolean(collection),
  });
  return {
    ...view,
    details: presentInfluenzaDetails(view.details, selectedRegion),
  };
}

function useDengueView(disease, selectedRegion, detailsOpen) {
  const enabled = Boolean(disease);
  const dengue = useMapData(disease?.resources.map, enabled, dengueMapData);
  const details = useDataset(
    disease?.resources.details,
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
// The selected catalog entry supplies the resource paths. Never call a hook dynamically.
export default function useDiseaseView(disease, selectedRegion, detailsOpen) {
  const id = disease?.id;
  const influenza = useInfluenzaView(
    id === INFLUENZA_VIEW_ID ? disease : null,
    selectedRegion,
    detailsOpen,
  );
  const dengue = useDengueView(
    id === DENGUE_VIEW_ID ? disease : null,
    selectedRegion,
    detailsOpen,
  );
  return selectDiseaseView(id, [influenza, dengue]);
}
