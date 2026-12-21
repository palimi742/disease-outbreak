import { useEffect, useSyncExternalStore } from "react";
import { datasetResource } from "../lib/datasetLoaders.js";
const idle = { status: "idle", data: null, error: null };
const noResource = { subscribe: () => () => {}, getSnapshot: () => idle };
export default function useDataset(key, enabled = true, kind = "snapshot") {
  const resource = key ? datasetResource(key, kind) : noResource;
  const state = useSyncExternalStore(
    resource.subscribe,
    resource.getSnapshot,
    resource.getSnapshot,
  );
  useEffect(() => {
    if (enabled && key && resource.getSnapshot().status === "idle")
      resource.load().catch(() => {});
  }, [resource, key, enabled]);
  return {
    ...(enabled ? state : idle),
    retry: () => resource.load?.().catch(() => {}),
  };
}
