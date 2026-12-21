import { formatValue } from "../surveillance/catalog.js";
import { NO_DATA_COLOR } from "../influenza.js";

// Transitional view contract: adapters own surveillance semantics; App owns
// selection and layout. MapKey/LearnMoreDialog still use their existing props
// until the generic components are introduced in Phase 6.3.
export const emptyGlobe = {
  getAreaColor: () => NO_DATA_COLOR,
  getAreaDescription: (area) => area.properties.name,
};

/**
 * Assemble a disease view from an adapter's resolved map and detail resources.
 * metric describes the displayed measurement/scale, not every source's case
 * definition. getObservation returns the original source-specific row.
 * Selection values must be finite reported measurements or null (never an
 * invented zero). Coverage/fallback wording belongs to the adapter.
 */
export function createDiseaseView({
  id,
  metric,
  data,
  details,
  selectedRegion,
  getObservation,
  getValue,
  getAreaColor,
  getAreaDescription,
  getExplanation,
  getFreshness,
  loadingName,
  legend,
  detailProps,
}) {
  const observation = getObservation(selectedRegion);
  const candidate = getValue(observation);
  const value = Number.isFinite(candidate) ? candidate : null;
  return {
    id,
    metric,
    ready: data.ready,
    error: data.error,
    getObservation,
    globe: { getAreaColor, getAreaDescription },
    selection: {
      value,
      formattedValue: !data.ready
        ? data.error
          ? "Unavailable"
          : "Loading…"
        : formatValue(value, metric),
      explanation: getExplanation(observation, value),
      status: data.error
        ? "Could not load this dataset. Open Learn more to retry."
        : !data.ready
          ? `Loading ${loadingName} data…`
          : getFreshness?.(observation),
    },
    legend,
    details: {
      ...detailProps,
      loadState: {
        loading: !data.ready || details.status !== "ready",
        error: data.error ?? details.error,
        retry: data.error ? data.retry : details.retry,
      },
    },
  };
}

// Compact map rows reference a separate detail resource. The adapters supply
// the appropriate lookup because the legacy detail payloads differ.
export function resolveDetail(row, lookup) {
  return row?.detailId ? lookup?.[row.detailId] : row;
}

export function selectDiseaseView(id, views) {
  return views.find((view) => view.id === id) ?? null;
}
