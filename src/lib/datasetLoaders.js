import { createDataResource } from "./dataResource.js";
import { loadDiseaseCatalog } from "./diseaseCatalogData.js";
import { mexicoLoaders } from "../data/maps/mexico-loaders.js";
import {
  loadMapDataset,
  mapDataSource,
  snapshotPath,
} from "./mapDataSource.js";
const loaders = {
  influenza: () =>
    import("../data/maps/influenza.json").then((module) => module.default),
  influenzaDetails: () =>
    import("../data/maps/influenza-details.json").then(
      (module) => module.default,
    ),
  dengue: () =>
    import("../data/maps/dengue.json").then((module) => module.default),
  dengueDetails: () =>
    import("../data/maps/dengue-details.json").then((module) => module.default),
  mexicoCatalog: () =>
    import("../data/maps/mexico-catalog.json").then((module) => module.default),
  ...mexicoLoaders,
};
const source = mapDataSource({
  mode: import.meta.env?.MODE,
  production: import.meta.env?.PROD,
  hosted: import.meta.env?.VITE_MAP_API,
});
const catalogResource = createDataResource(() =>
  loadDiseaseCatalog(source, undefined, () =>
    import("../data/maps/disease-catalog.json").then(
      (module) => module.default,
    ),
  ),
);
const resources = new Map();
export function datasetResource(key) {
  if (key === "diseaseCatalog") return catalogResource;
  if (!resources.has(key)) {
    snapshotPath(key);
    if (source === "static" && !Object.hasOwn(loaders, key)) {
      throw new Error(`Unknown dataset: ${key}`);
    }
    const loader =
      source === "static" ? loaders[key] : () => loadMapDataset(key, source);
    resources.set(key, createDataResource(loader));
  }
  return resources.get(key);
}
