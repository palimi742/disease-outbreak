import NationalDetails from "../../components/national/NationalDetails.jsx";
import { createElement } from "react";
import MeaslesDetails from "../../components/measles/MeaslesDetails.jsx";
import GlobalDengueDetails from "../../components/dengue/GlobalDengueDetails.jsx";
import InfluenzaDetails from "../../components/influenza/InfluenzaDetails.jsx";
import MexicoRegionalReport from "../../components/mexico/MexicoRegionalReport.jsx";

// Disease-specific panels are composed here, not selected by the dialog.
// Supplementary reports have independent loading and retry states.
export function presentInfluenzaDetails(model, selectedRegion) {
  return {
    loadState: model.loadState,
    supplement: model.mexicoReport
      ? createElement(MexicoRegionalReport, {
          ...model.mexicoReport,
          selectedRegion,
        })
      : null,
    content: createElement(InfluenzaDetails, {
      ...model,
      selectedRegion,
    }),
  };
}

export function presentDengueDetails(model, selectedRegion) {
  return {
    loadState: model.loadState,
    content: createElement(GlobalDengueDetails, {
      data: model.dengue,
      observation: model.dengueObservation,
      selectedArea: selectedRegion,
    }),
  };
}

export function presentMeaslesDetails(model, selectedRegion) {
  return {
    loadState: model.loadState,
    content: createElement(MeaslesDetails, {
      ...model,
      selectedArea: selectedRegion,
    }),
  };
}

export function presentNationalDetails(model, selectedArea) {
  return {
    loadState: model.loadState,
    content: createElement(NationalDetails, { ...model, selectedArea }),
  };
}
