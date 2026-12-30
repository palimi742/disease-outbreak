import { nationalMetricIds } from "./surveillance/nationalCatalog.js";
import {
  loadPrivateMeasles,
  privateMeaslesPaths,
} from "./privateMeaslesSource.js";
import { createDataResource } from "./dataResource.js";
import { loadDiseaseCatalog } from "./diseaseCatalogData.js";
import { snapshotLoaders } from "../data/maps/snapshot-loaders.js";
import { loadMapDataset, mapDataSource } from "./mapDataSource.js";
import {
  DISEASE_CATALOG_PATH,
  isSnapshotPath,
} from "./surveillance/diseaseCatalog.js";
import { validatePeriodIndex } from "./surveillance/publishedResources.js";

const source = mapDataSource({
  mode: import.meta.env?.MODE,
  production: import.meta.env?.PROD,
  hosted: import.meta.env?.VITE_MAP_API,
});
const nationalPreview =
  import.meta.env?.DEV && import.meta.env?.MODE === "national-local";
async function loadNational(path) {
  const response = await fetch("/_local-national/" + path, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Unable to load private national snapshot");
  return response.json();
}
const catalogResource = createDataResource(() =>
  loadDiseaseCatalog(
    source,
    undefined,
    nationalPreview
      ? () => loadNational(DISEASE_CATALOG_PATH)
      : snapshotLoaders[DISEASE_CATALOG_PATH],
  ),
);
const resources = new Map();

// Logical snapshot paths come from the validated published catalog or index.
// Static imports are generated from the exact publication set, and the API
// independently checks authorization against the database catalog and index.
export function datasetResource(path, kind = "snapshot") {
  if (path === "diseaseCatalog") return catalogResource;
  if (!isSnapshotPath(path) || path === DISEASE_CATALOG_PATH)
    throw new Error("Invalid map snapshot path");
  if (!["snapshot", "period-index"].includes(kind))
    throw new Error("Invalid map resource kind");
  const key = `${kind}:${path}`;
  if (!resources.has(key)) {
    resources.set(
      key,
      createDataResource(async () => {
        if (
          nationalPreview &&
          Object.hasOwn(
            nationalMetricIds,
            path.replace(/(-details)?\.json$/, ""),
          )
        )
          return loadNational(path);
        let data;
        if (
          source === "private-measles" &&
          privateMeaslesPaths.includes(path)
        ) {
          data = await loadPrivateMeasles(path);
        } else if (source === "static" || source === "private-measles") {
          if (!Object.hasOwn(snapshotLoaders, path))
            throw new Error("Unpublished static resource");
          data = await snapshotLoaders[path]();
        } else {
          data = await loadMapDataset(path, source);
        }
        return kind === "period-index" ? validatePeriodIndex(data) : data;
      }),
    );
  }
  return resources.get(key);
}
