import { useMemo } from "react";
import useDataset from "./useDataset.js";
import { dengueMapData } from "../lib/mapSnapshots.js";
export default function useDengueData(enabled) {
  const resource = useDataset("dengue", enabled);
  const data = useMemo(
    () => dengueMapData(resource.data, enabled),
    [resource.data, enabled],
  );
  return { ...data, error: resource.error, retry: resource.retry };
}
