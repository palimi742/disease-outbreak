import { useMemo } from "react";
import useDataset from "./useDataset.js";

// Each adapter supplies a decoder; the resource loading/cache is shared.
export default function useMapData(path, enabled, decode) {
  const resource = useDataset(path, enabled);
  const data = useMemo(
    () => decode(resource.data, enabled),
    [resource.data, enabled, decode],
  );
  return { ...data, error: resource.error, retry: resource.retry };
}
