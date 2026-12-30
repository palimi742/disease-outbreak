import {
  atlas,
  nationalMetrics,
  nationalMapData,
  buildNationalView,
} from "../lib/views/nationalView.js";
import useDataset from "./useDataset.js";
import useMapData from "./useMapData.js";
import { influenzaMapData, dengueMapData } from "../lib/mapSnapshots.js";
import useMexicoInfluenzaData from "./useMexicoInfluenzaData.js";
import {
  buildInfluenzaView,
  INFLUENZA_VIEW_ID,
  isMexicoState,
} from "../lib/views/influenzaView.js";
import { buildDengueView, DENGUE_VIEW_ID } from "../lib/views/dengueView.js";
import {
  buildMeaslesView,
  measlesMapData,
  MEASLES_VIEW_ID,
} from "../lib/views/measlesView.js";
import { selectDiseaseView } from "../lib/views/diseaseView.js";
const {
  presentNationalDetails,
  presentInfluenzaDetails,
  presentDengueDetails,
  presentMeaslesDetails,
} = await import("../lib/views/detailPresentation.js");

function useInfluenzaView(disease, selectedRegion, detailsOpen) {
  const enabled = Boolean(disease);
  const collection = disease?.resources.periodCollections.find(
    ({ id }) => id === "mexico",
  );
  const mexicoAvailable = Boolean(collection && isMexicoState(selectedRegion));
  const reportEnabled = enabled && detailsOpen && mexicoAvailable;
  const data = useMapData(disease?.resources.map, enabled, influenzaMapData);
  const mexico = useMexicoInfluenzaData(
    selectedRegion,
    collection,
    reportEnabled,
  );
  const details = useDataset(
    disease?.resources.details,
    enabled && detailsOpen && data.ready,
  );
  const mexicoDetails = useDataset(
    mexico.detailPath,
    reportEnabled && mexico.ready,
  );
  const view = buildInfluenzaView({
    data,
    mexico: mexicoAvailable ? mexico : null,
    mexicoDetails,
    details,
    selectedRegion,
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

function useMeaslesView(disease, selectedRegion, detailsOpen, regionalScope) {
  const enabled = Boolean(disease);
  const data = useMapData(disease?.resources.map, enabled, measlesMapData);
  const details = useDataset(
    disease?.resources.details,
    enabled && detailsOpen && data.ready,
  );
  const view = buildMeaslesView({
    data,
    details,
    selectedRegion,
    regionalScope,
  });
  return {
    ...view,
    details: presentMeaslesDetails(view.details, selectedRegion),
  };
}

// Keep hooks in a fixed order and gate network requests by selected ID. This
// preserves influenza's regional report week/settings when switching to another disease.
// The selected catalog entry supplies the resource paths. Never call a hook dynamically.
export default function useDiseaseView(
  disease,
  selectedRegion,
  detailsOpen,
  regionalScope,
) {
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
  const measles = useMeaslesView(
    id === MEASLES_VIEW_ID ? disease : null,
    selectedRegion,
    detailsOpen,
    regionalScope,
  );
  const national = Object.hasOwn(nationalMetrics, id) ? disease : null;
  const data = useMapData(
    national?.resources.map,
    Boolean(national),
    nationalMapData,
  );
  const details = useDataset(
    national?.resources.details,
    Boolean(national && detailsOpen && data.ready),
  );
  if (national) {
    const view = buildNationalView(
      national,
      data,
      details,
      selectedRegion,
      regionalScope,
    );
    return {
      ...view,
      details: presentNationalDetails(view.details, selectedRegion),
    };
  }
  const base = selectDiseaseView(id, [influenza, dengue, measles]);
  return atlas ? atlas.extendPreview(base, selectedRegion) : base;
}
