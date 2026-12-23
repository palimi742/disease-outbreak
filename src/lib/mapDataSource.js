import { PRIVATE_MEASLES_MODE } from "./privateMeaslesSource.js";
import {
  DISEASE_CATALOG_PATH,
  isSnapshotPath,
} from "./surveillance/diseaseCatalog.js";

export function mapDataSource({ mode, production, hosted }) {
  if (mode === PRIVATE_MEASLES_MODE && !production) return "private-measles";
  if (mode === "database") return "local-api";
  if (production && hosted?.trim().toLowerCase() === "true") {
    return "hosted-api";
  }
  return "static";
}

export async function loadMapDataset(path, source, fetcher = fetch) {
  if (!isSnapshotPath(path) || path === DISEASE_CATALOG_PATH)
    throw new Error("Invalid map snapshot path");
  let url;
  if (source === "local-api") {
    url = `/api/maps/${path}`;
  } else if (source === "hosted-api") {
    url = `/api/maps?path=${encodeURIComponent(path)}`;
  } else {
    throw new Error(`Unknown map API source: ${source}`);
  }
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`Unable to load ${path} (HTTP ${response.status})`);
  }
  return response.json();
}
