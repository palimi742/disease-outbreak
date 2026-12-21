import { createElement } from "react";
import GlobalDengueDetails from "../../components/dengue/GlobalDengueDetails.jsx";
import InfluenzaDetails from "../../components/influenza/InfluenzaDetails.jsx";
import MetricSelector from "../../components/influenza/MetricSelector.jsx";

// Disease-specific panels are composed here, not selected by the dialog.
// Controls remain available during loading/error so users can change the metric.
export function presentInfluenzaDetails(model, selectedRegion) {
  return {
    loadState: model.loadState,
    controls: createElement(MetricSelector, {
      metric: model.metric,
      onMetricChange: model.onMetricChange,
      mexicoAvailable: model.mexicoAvailable,
    }),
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
