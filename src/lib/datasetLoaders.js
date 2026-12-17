import { createDataResource } from "./dataResource.js";
import { mexicoLoaders } from "../data/maps/mexico-loaders.js";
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
const resources = new Map();
export function datasetResource(key) {
  if (!resources.has(key)) {
    if (!loaders[key]) throw new Error(`Unknown dataset: ${key}`);
    resources.set(key, createDataResource(loaders[key]));
  }
  return resources.get(key);
}
