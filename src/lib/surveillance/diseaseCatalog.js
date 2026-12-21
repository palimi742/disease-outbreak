// The public discovery contract is intentionally separate from the ingestion
// registry. A known disease or metric is not necessarily published on the map.
export const DISEASE_CATALOG_VERSION = 1;
export const DISEASE_CATALOG_PATH = "disease-catalog.json";

const stableId = /^[a-z][a-z0-9_-]*$/;
const snapshotFile = /^(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_-]*\.json$/;
const snapshotDirectory = /^(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9_-]*$/;
const metricKinds = new Set(["proportion", "count", "rate"]);
const nonemptyText = (value) =>
  typeof value === "string" && value.length > 0 && value.trim() === value;
const matches = (value, pattern) =>
  typeof value === "string" && pattern.test(value) && value.trim() === value;
const hasFields = (value, fields) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === fields.length &&
  fields.every((field) => Object.hasOwn(value, field));

export const isSnapshotPath = (value) => matches(value, snapshotFile);

function requireValid(condition, label) {
  if (!condition) throw new Error(`Invalid disease catalog: ${label}`);
}

function unique(value, seen, label) {
  requireValid(!seen.has(value), `duplicate ${label}: ${value}`);
  seen.add(value);
}

// Accept JSON-compatible public metadata, not raw data, internal file paths, or
// arbitrary URLs. Availability and resource contents are checked during
// snapshot generation, not by this structural validator.
export function validateDiseaseCatalog(catalog) {
  requireValid(
    hasFields(catalog, ["schemaVersion", "diseases"]) &&
      catalog.schemaVersion === DISEASE_CATALOG_VERSION &&
      Array.isArray(catalog.diseases),
    "schema version or envelope",
  );
  const diseaseIds = new Set();
  const directPaths = new Set([DISEASE_CATALOG_PATH]);
  const directories = new Set();
  for (const disease of catalog.diseases) {
    requireValid(
      hasFields(disease, ["id", "name", "aliases", "metrics", "resources"]) &&
        matches(disease.id, stableId) &&
        nonemptyText(disease.name) &&
        Array.isArray(disease.aliases) &&
        Array.isArray(disease.metrics) &&
        disease.metrics.length > 0,
      "disease identity or metadata",
    );
    unique(disease.id, diseaseIds, "disease ID");
    const searchNames = new Set([disease.name.toLowerCase()]);
    for (const alias of disease.aliases) {
      requireValid(nonemptyText(alias), "alias");
      unique(alias.toLowerCase(), searchNames, "search name");
    }
    const metricIds = new Set();
    for (const metric of disease.metrics) {
      requireValid(
        hasFields(metric, ["id", "name", "kind", "unit", "definition"]) &&
          matches(metric.id, stableId) &&
          nonemptyText(metric.name) &&
          metricKinds.has(metric.kind) &&
          nonemptyText(metric.unit) &&
          nonemptyText(metric.definition),
        "metric metadata",
      );
      unique(metric.id, metricIds, "metric ID");
    }
    const { resources } = disease;
    requireValid(
      hasFields(resources, ["map", "details", "periodCollections"]) &&
        matches(resources.map, snapshotFile) &&
        matches(resources.details, snapshotFile) &&
        resources.map !== resources.details &&
        Array.isArray(resources.periodCollections),
      "map or detail resources",
    );
    unique(resources.map, directPaths, "resource path");
    unique(resources.details, directPaths, "resource path");
    const collectionIds = new Set();
    for (const collection of resources.periodCollections) {
      requireValid(
        hasFields(collection, [
          "id",
          "index",
          "mapDirectory",
          "detailDirectory",
        ]) &&
          matches(collection.id, stableId) &&
          matches(collection.index, snapshotFile) &&
          matches(collection.mapDirectory, snapshotDirectory) &&
          matches(collection.detailDirectory, snapshotDirectory) &&
          collection.mapDirectory !== collection.detailDirectory &&
          collection.index !== resources.map &&
          collection.index !== resources.details,
        "period collection resources",
      );
      unique(collection.id, collectionIds, "period collection ID");
      unique(collection.index, directPaths, "resource path");
      unique(collection.mapDirectory, directories, "period directory");
      unique(collection.detailDirectory, directories, "period directory");
    }
  }
  // A direct resource may not bypass a collection's indexed-date check.
  for (const path of directPaths) {
    const directory = path.slice(0, path.lastIndexOf("/"));
    requireValid(
      !directories.has(directory),
      "direct resource in period directory",
    );
  }
  return catalog;
}
