import {
  DISEASE_CATALOG_PATH,
  isSnapshotPath,
  validateDiseaseCatalog,
} from "./diseaseCatalog.js";

export function isPeriodEnd(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

// A period is available only if the published index explicitly lists it.
export function validatePeriodIndex(index) {
  if (!Array.isArray(index?.periods) || index.periods.length === 0)
    throw new Error("Invalid published period index");
  const dates = new Set();
  for (const period of index.periods) {
    const date = period?.periodEnd;
    if (!isPeriodEnd(date) || dates.has(date))
      throw new Error("Invalid or duplicate published period");
    dates.add(date);
  }
  if (!dates.has(index.defaultPeriodEnd))
    throw new Error("Invalid default published period");
  return index;
}

export function periodPath(collection, periodEnd, kind) {
  if (
    !collection ||
    !isPeriodEnd(periodEnd) ||
    !["map", "details"].includes(kind)
  )
    return null;
  const directory =
    kind === "map" ? collection.mapDirectory : collection.detailDirectory;
  const path = `${directory}/${periodEnd}.json`;
  return isSnapshotPath(path) ? path : null;
}

export function indexedPeriodPath(collection, index, periodEnd, kind) {
  return index?.periods.some((period) => period.periodEnd === periodEnd)
    ? periodPath(collection, periodEnd, kind)
    : null;
}

// Returns a direct resource or a candidate requiring an exact index lookup.
export function findPublishedResource(catalog, path) {
  if (!isSnapshotPath(path) || path === DISEASE_CATALOG_PATH) return null;
  for (const { resources } of catalog.diseases) {
    if (path === resources.map || path === resources.details) return { path };
    for (const collection of resources.periodCollections) {
      if (path === collection.index) return { path };
      const periodEnd = path.split("/").at(-1).slice(0, -5);
      if (
        path === periodPath(collection, periodEnd, "map") ||
        path === periodPath(collection, periodEnd, "details")
      )
        return { path, index: collection.index, periodEnd };
    }
  }
  return null;
}

// Publication and static import generation share an exact resource set. Files
// emitted for an unavailable disease/collection must never become public.
export function publishedSnapshotPaths(catalog, files) {
  validateDiseaseCatalog(catalog);
  const paths = new Set();
  function add(path) {
    if (!isSnapshotPath(path) || paths.has(path) || !Object.hasOwn(files, path))
      throw new Error(
        `Invalid, duplicate or missing published resource: ${path}`,
      );
    paths.add(path);
  }
  for (const { resources } of catalog.diseases) {
    add(resources.map);
    add(resources.details);
    for (const collection of resources.periodCollections) {
      add(collection.index);
      const index = validatePeriodIndex(files[collection.index]);
      for (const { periodEnd } of index.periods) {
        add(periodPath(collection, periodEnd, "map"));
        add(periodPath(collection, periodEnd, "details"));
      }
    }
  }
  add(DISEASE_CATALOG_PATH);
  return [...paths];
}
