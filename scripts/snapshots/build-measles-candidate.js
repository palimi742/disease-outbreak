import {
  acceptBundle,
  canonical,
} from "../../src/lib/surveillance/contracts.js";
import { selectWhoMeaslesPreview } from "../../src/lib/surveillance/whoMeasles.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";
import {
  buildDiseaseCatalog,
  DISEASE_CATALOG_PATH,
} from "./build-disease-catalog.js";

const equal = (a, b) => canonical(a) === canonical(b);
const requireValid = (condition, message) => {
  if (!condition)
    throw new Error(`Cannot build private Measles candidate: ${message}`);
};
const metricId = "measles_provisional_reported_cases";

// Private preview remains separate from database sync and normal snapshot generation.
// The returned resources are for a private filesystem candidate only.
export function buildMeaslesCandidate(baseline, local, metadata, mappedCodes) {
  requireValid(
    local.localOnly === true &&
      equal(local.metadata, metadata) &&
      metadata.reuseReview.status === "local_preparation_only" &&
      metadata.reuseReview.publicRedistributionCleared === false,
    "local-only metadata mismatch",
  );
  const bundle = acceptBundle(local.archivedBundle);
  requireValid(
    bundle.datasets.length === 1 &&
      bundle.datasets[0].localOnly === true &&
      bundle.datasets[0].id === metadata.datasetId &&
      bundle.datasets[0].diseaseId === "measles" &&
      bundle.runs.length === 1 &&
      bundle.runs[0].status === "validated_local_candidate" &&
      bundle.runs[0].artifactHash === metadata.artifacts[0].sha256 &&
      bundle.observations.length === metadata.recordCount &&
      bundle.sources.length === 1 &&
      equal(bundle.sources[0], metadata.source),
    "source validation or provenance mismatch",
  );
  const preview = selectWhoMeaslesPreview(bundle, metadata, mappedCodes);
  requireValid(
    equal(preview, local.preview),
    "stored preview differs from source selection",
  );
  const selected = new Set(preview.selectedObservationIds);
  const baseCatalog = baseline.files[DISEASE_CATALOG_PATH];
  const basePaths = publishedSnapshotPaths(baseCatalog, baseline.files);
  requireValid(
    !baseCatalog.diseases.some((d) => d.id === "measles") &&
      !Object.hasOwn(baseline.files, "measles.json") &&
      !Object.hasOwn(baseline.files, "measles-details.json") &&
      basePaths.length === Object.keys(baseline.files).length,
    "baseline is not an isolated published resource set",
  );

  const series = new Map(bundle.series.map((s) => [s.id, s]));
  const locations = new Map(bundle.locations.map((l) => [l.id, l]));
  const seenCountries = new Set();
  const observations = [];
  const details = {};
  for (const row of bundle.observations) {
    if (!selected.has(row.id)) continue;
    const s = series.get(row.seriesId);
    const location = locations.get(s.locationId);
    const countryCode = location.externalCodes.iso3;
    const sourceCount = row.sourceDetails["Measles \ntotal"];
    requireValid(
      s.metricId === metricId &&
        location.level === "country" &&
        location.id === `country:${countryCode}` &&
        countryCode === row.sourceDetails.ISO3 &&
        location.name === row.sourceDetails.Country &&
        !seenCountries.has(countryCode) &&
        equal(row.period, preview.selection.period) &&
        row.provisional === true &&
        row.period.end <= metadata.sourceDataAsOf &&
        ((row.status === "reported" &&
          typeof sourceCount === "string" &&
          /^\d+$/.test(sourceCount) &&
          row.value === Number(sourceCount)) ||
          (row.status === "missing" &&
            sourceCount === null &&
            row.value === null)),
      `source parity or selected geography mismatch at ${row.id}`,
    );
    seenCountries.add(countryCode);
    const detailId = `country:${countryCode}`;
    const detail = {
      ...row,
      countryCode,
      countryName: location.name,
      observedLocationLevel: location.level,
      observedLocationId: location.id,
      metricId,
      source: metadata.source,
    };
    details[detailId] = detail;
    observations.push([
      countryCode,
      {
        countryCode,
        countryName: detail.countryName,
        observedLocationLevel: detail.observedLocationLevel,
        observedLocationId: detail.observedLocationId,
        metricId,
        period: row.period,
        value: row.value,
        status: row.status,
        provisional: row.provisional,
        qualityFlags: row.qualityFlags,
        sourceId: detail.source.id,
        detailId,
      },
    ]);
  }
  requireValid(
    observations.length === selected.size &&
      observations.length === preview.selection.countryRows &&
      observations.filter(([, r]) => r.status === "reported").length ===
        preview.selection.reported &&
      observations.filter(([, r]) => r.value === 0).length ===
        preview.selection.zeros,
    "selected observations do not reconcile",
  );

  const profile = {
    source: metadata.source,
    sourceDataAsOf: metadata.sourceDataAsOf,
    retrievedOn: metadata.retrievedOn,
    periodEvidence: metadata.periodEvidence,
    reuseReview: metadata.reuseReview,
  };
  const map = {
    schemaVersion: 1,
    localOnly: true,
    period: preview.selection.period,
    observations,
    sourceProfiles: {
      [metadata.source.id]: {
        source: {
          id: metadata.source.id,
          publisher: metadata.source.publisher,
          landingUrl: metadata.source.landingUrl,
        },
        sourceDataAsOf: metadata.sourceDataAsOf,
        retrievedOn: metadata.retrievedOn,
      },
    },
    coverage: {
      reportingYear: metadata.year,
      sourceLocations: bundle.locations.length,
      mappedReportersInYear: preview.mappedReportersInYear,
      sourceRows: preview.selection.countryRows,
      reportedLocations: preview.selection.reported,
      mappedReports: preview.selection.mappedReported,
      mappedZeros: preview.selection.mappedZeros,
      mappedCoverageFraction: preview.selection.coverageFraction,
      coveragePolicy: metadata.previewPolicy.status,
      regionalCoverage: false,
    },
  };
  const files = {
    ...baseline.files,
    "measles.json": map,
    "measles-details.json": {
      localOnly: true,
      sourceProfiles: { [metadata.source.id]: profile },
      observations: details,
    },
  };
  const publications = [
    ...baseCatalog.diseases.map(({ id, resources }) => ({ id, resources })),
    {
      id: "measles",
      resources: {
        map: "measles.json",
        details: "measles-details.json",
        periodCollections: [],
      },
    },
  ];
  // Validate the original bundles plus the selected private observations using
  // the same catalog builder. No unselected history is exposed to the candidate.
  const catalog = buildDiseaseCatalog(files, publications, [
    ...baseline.bundles,
    {
      ...bundle,
      observations: bundle.observations.filter((r) => selected.has(r.id)),
    },
  ]);
  requireValid(
    catalog.diseases.some((d) => d.id === "measles") &&
      equal(
        catalog.diseases.filter((d) => d.id !== "measles"),
        baseCatalog.diseases,
      ),
    "baseline catalog entries changed or Measles not available",
  );
  files[DISEASE_CATALOG_PATH] = catalog;
  const paths = publishedSnapshotPaths(catalog, files);
  requireValid(
    paths.length === basePaths.length + 2 &&
      paths.length === Object.keys(files).length &&
      basePaths
        .filter((path) => path !== DISEASE_CATALOG_PATH)
        .every((path) => equal(files[path], baseline.files[path])),
    "baseline payload or resource count changed",
  );
  return {
    localOnly: true,
    files: Object.fromEntries(paths.map((path) => [path, files[path]])),
    summary: {
      baselineResources: basePaths.length,
      candidateResources: paths.length,
      existingUnchangedPayloads: basePaths.length - 1,
      period: map.period,
      sourceRows: observations.length,
      mappedReports: map.coverage.mappedReports,
      mappedZeros: map.coverage.mappedZeros,
      diseases: catalog.diseases.map(({ id }) => id),
    },
  };
}
