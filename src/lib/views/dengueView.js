import {
  dengueForArea,
  dengueAreaColor,
  dengueAreaDescription,
  dengueCardExplanation,
  dengueFreshness,
} from "../surveillance/dengueView.js";
import { createDiseaseView, resolveDetail } from "./diseaseView.js";

export const DENGUE_VIEW_ID = "dengue";

export function buildDengueView({ dengue, details, selectedRegion }) {
  const detailedDengue = details.data
    ? { ...dengue, sourceProfiles: details.data.sourceProfiles }
    : dengue;
  const getObservation = (area) => dengueForArea(area, dengue.observations);
  return createDiseaseView({
    id: DENGUE_VIEW_ID,
    metric: dengue.metric,
    data: dengue,
    details,
    selectedRegion,
    getObservation,
    getValue: (row) => (row?.status === "reported" ? row.value : null),
    getAreaColor: (area) =>
      dengueAreaColor(area, dengue.observations, dengue.color),
    getAreaDescription: (area) =>
      dengueAreaDescription(area, dengue.observations),
    getExplanation: (row) =>
      dengueCardExplanation(row, dengue.description, selectedRegion),
    getFreshness: (row) =>
      dengueFreshness(
        row,
        dengue.sourceProfiles,
        selectedRegion,
        dengue.coverage,
      ),
    loadingName: "dengue",
    legend: {
      title: dengue.metric.name,
      unitLabel: dengue.metric.unit,
      maxSuffix: "+",
      metricColor: dengue.color,
      ticks: [0, 25, 500, 5000, 100000],
      reportingNote:
        "2026 reports only. Reporting periods vary: weekly, monthly and year-to-date counts.",
    },
    detailProps: {
      dengue: detailedDengue,
      dengueObservation: resolveDetail(
        getObservation(selectedRegion),
        details.data?.observations,
      ),
    },
  });
}
