import { useMemo } from "react";
import useDataset from "./useDataset.js";
import { influenzaMapData } from "../lib/mapSnapshots.js";
export default function useAutomaticInfluenzaData(enabled) {
  const resource = useDataset("influenza", enabled);
  const data = useMemo(
    () => influenzaMapData(resource.data, enabled),
    [resource.data, enabled],
  );
  return { ...data, error: resource.error, retry: resource.retry };
}
