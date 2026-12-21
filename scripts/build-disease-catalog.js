import { diseases, metrics } from "../src/lib/surveillance/catalog.js";
import { canonical } from "../src/lib/surveillance/contracts.js";
import {
  DISEASE_CATALOG_VERSION,
  validateDiseaseCatalog,
} from "../src/lib/surveillance/diseaseCatalog.js";

export const DISEASE_CATALOG_PATH = "disease-catalog.json";

function requireValid(condition, message) {
  if (!condition) throw new Error(`Cannot publish disease catalog: ${message}`);
}

const recordKey = (provenance) =>
  canonical([provenance?.ingestionRunId, provenance?.sourceRecordLocator]);

// Resolve served records back to validated observations, rather than inferring
// their metric from a filename or advertising everything in the registry.
function observationIndex(bundles) {
  const byId = new Map();
  const byRecord = new Map();
  for (const bundle of bundles) {
    const series = new Map(bundle.series.map((entry) => [entry.id, entry]));
    for (const row of bundle.observations) {
      const entry = { row, series: series.get(row.seriesId) };
      requireValid(entry.series, `unknown series ${row.seriesId}`);
      requireValid(!byId.has(row.id), `duplicate observation ${row.id}`);
      byId.set(row.id, entry);
      const key = recordKey(row.provenance);
      // A single raw record may support multiple metrics; legacy detail rows
      // without observation IDs can only resolve unambiguous records.
      byRecord.set(key, byRecord.has(key) ? null : entry);
    }
  }
  return (detail) =>
    detail.shared
      ? byRecord.get(recordKey(detail.shared.provenance))
      : byId.get(detail.id);
}

const equal = (a, b) => canonical(a) === canonical(b);
const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function matchesDetail(row, detail) {
  return Object.entries(row).every(([key, value]) => {
    if (key === "detailId") return true;
    if (key === "sourceId") return value === detail.source?.id;
    if (key === "shared" || key === "sourceDetails") {
      return (
        isObject(value) &&
        isObject(detail[key]) &&
        Object.entries(value).every(([field, fieldValue]) =>
          equal(fieldValue, detail[key][field]),
        )
      );
    }
    return equal(value, detail[key]);
  });
}

function readResource(files, path) {
  requireValid(Object.hasOwn(files, path), `missing snapshot ${path}`);
  return files[path];
}

function pairMetrics(files, entry, mapPath, detailPath, resolve, periodEnd) {
  const map = readResource(files, mapPath);
  const detailSnapshot = readResource(files, detailPath);
  // Existing main maps use keyed tuples; period snapshots use flat rows. Dengue
  // wraps the detail dictionary with source profiles. Keep those formats intact.
  requireValid(
    Array.isArray(map) ||
      (isObject(map) &&
        Array.isArray(map.observations) &&
        (map.regionalObservations === undefined ||
          Array.isArray(map.regionalObservations))),
    `invalid map ${mapPath}`,
  );
  const rows = Array.isArray(map)
    ? map
    : [...map.observations, ...(map.regionalObservations ?? [])].map((pair) => {
        requireValid(
          Array.isArray(pair) && pair.length === 2,
          `invalid row ${mapPath}`,
        );
        return pair[1];
      });
  const details = detailSnapshot?.observations ?? detailSnapshot;
  requireValid(isObject(details), `invalid details ${detailPath}`);
  const ids = new Set();
  const found = new Set();
  for (const row of rows) {
    const id = row?.detailId;
    requireValid(
      typeof id === "string" && !ids.has(id) && Object.hasOwn(details, id),
      `unmatched or duplicate detail ${mapPath}:${id}`,
    );
    ids.add(id);
    const detail = details[id];
    requireValid(
      isObject(detail) && matchesDetail(row, detail),
      `map/detail mismatch ${mapPath}:${id}`,
    );
    const accepted = resolve(detail);
    requireValid(
      accepted?.series.diseaseId === entry.id,
      `unverified disease observation ${mapPath}:${id}`,
    );
    const { row: observation, series } = accepted;
    const legacy = Boolean(detail.shared);
    requireValid(
      (legacy
        ? detail.shared.value === observation.value &&
          detail.status === observation.provenance.legacyStatus &&
          equal(detail.shared.provenance, observation.provenance) &&
          Object.entries(observation.sourceDetails).every(([field, value]) =>
            equal(detail[field], value),
          )
        : detail.value === observation.value &&
          detail.status === observation.status &&
          detail.seriesId === observation.seriesId &&
          detail.metricId === series.metricId &&
          equal(detail.period, observation.period) &&
          equal(detail.provenance, observation.provenance)) &&
        (periodEnd === undefined ||
          (observation.period.end === periodEnd &&
            detail.periodEnd === periodEnd)),
      `observation mismatch ${mapPath}:${id}`,
    );
    requireValid(
      Object.hasOwn(metrics, series.metricId),
      `unknown metric ${series.metricId}`,
    );
    if (observation.status === "reported" && Number.isFinite(observation.value))
      found.add(series.metricId);
  }
  requireValid(
    ids.size === Object.keys(details).length,
    `unreferenced details ${detailPath}`,
  );
  return found;
}

const validDate = (date) =>
  typeof date === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) &&
  new Date(date).toISOString().slice(0, 10) === date;

export function buildDiseaseCatalog(files, publications, bundles) {
  const resolve = observationIndex(bundles);
  const result = [];
  const diseaseIds = new Set();
  for (const entry of publications) {
    requireValid(
      Object.hasOwn(diseases, entry.id) && !diseaseIds.has(entry.id),
      `unknown or duplicate disease ${entry.id}`,
    );
    diseaseIds.add(entry.id);
    const { resources } = entry;
    const found = pairMetrics(
      files,
      entry,
      resources.map,
      resources.details,
      resolve,
    );
    const periodCollections = [];
    for (const collection of resources.periodCollections) {
      const index = readResource(files, collection.index);
      requireValid(
        Array.isArray(index?.periods) && index.periods.length > 0,
        `invalid period index ${collection.index}`,
      );
      const dates = new Set();
      const collectionMetrics = new Set();
      for (const { periodEnd } of index.periods) {
        requireValid(
          validDate(periodEnd) && !dates.has(periodEnd),
          `invalid or duplicate period ${collection.index}:${periodEnd}`,
        );
        dates.add(periodEnd);
        for (const id of pairMetrics(
          files,
          entry,
          `${collection.mapDirectory}/${periodEnd}.json`,
          `${collection.detailDirectory}/${periodEnd}.json`,
          resolve,
          periodEnd,
        ))
          collectionMetrics.add(id);
      }
      requireValid(
        dates.has(index.defaultPeriodEnd),
        `unknown default period ${collection.index}`,
      );
      if (collectionMetrics.size) {
        periodCollections.push(collection);
        for (const id of collectionMetrics) found.add(id);
      }
    }
    if (!found.size) continue;
    const { id, name, aliases } = diseases[entry.id];
    result.push({
      id,
      name,
      aliases: [...aliases],
      metrics: [...found].sort().map((id) => {
        const { name, kind, unit, definition } = metrics[id];
        return { id, name, kind, unit, definition };
      }),
      resources: { ...resources, periodCollections },
    });
  }
  return validateDiseaseCatalog({
    schemaVersion: DISEASE_CATALOG_VERSION,
    diseases: result.sort((a, b) => a.id.localeCompare(b.id)),
  });
}
