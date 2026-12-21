import useDataset from "./useDataset.js";
import { indexedPeriodPath } from "../lib/surveillance/publishedResources.js";

export default function usePeriodCollection(
  collection,
  enabled,
  selectedPeriod,
) {
  const index = useDataset(collection?.index, enabled, "period-index");
  const periodEnd = index.data?.periods.some(
    (period) => period.periodEnd === selectedPeriod,
  )
    ? selectedPeriod
    : index.data?.defaultPeriodEnd;
  const mapPath = indexedPeriodPath(collection, index.data, periodEnd, "map");
  const detailPath = indexedPeriodPath(
    collection,
    index.data,
    periodEnd,
    "details",
  );
  const map = useDataset(mapPath, enabled && Boolean(index.data));
  return {
    index: index.data,
    rows: map.data,
    periodEnd,
    detailPath,
    ready: Boolean(index.data && map.data),
    error: index.error ?? map.error,
    retry: index.error ? index.retry : map.retry,
  };
}
