import { canonical } from "../../src/lib/surveillance/contracts.js";
import {
  adaptCdcMeasles,
  cdcMeaslesDiagnostics,
} from "../../src/lib/surveillance/cdcMeasles.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";
import {
  buildDiseaseCatalog,
  DISEASE_CATALOG_PATH,
} from "./build-disease-catalog.js";

const metricId = "measles_cdc_confirmed_resident_cases";
const equal = (a, b) => canonical(a) === canonical(b);
const check = (condition, message) => {
  if (!condition)
    throw new Error(`Invalid private CDC Measles candidate: ${message}`);
};

// Use the ordinary three-disease release as the baseline. This function never
// writes a serving resource, registers a loader or changes the release builder.
export function buildCdcMeaslesCandidate(
  baseline,
  local,
  metadata,
  raw,
  geometry,
) {
  const bundle = adaptCdcMeasles(raw, metadata, geometry);
  const diagnostics = cdcMeaslesDiagnostics(bundle);
  check(
    local.localOnly === true &&
      equal(local.metadata, metadata) &&
      equal(local.bundle, bundle) &&
      equal(local.diagnostics, diagnostics) &&
      equal(diagnostics, metadata.expectedDiagnostics),
    "prepared/source parity or reviewed counts mismatch",
  );
  return composeCdcMeasles(baseline, bundle, metadata, true);
}

// Shared map/detail/catalog assembly for the private candidate and the
// separately validated selected release. The caller validates source parity.
export function composeCdcMeasles(baseline, bundle, metadata, localOnly) {
  const diagnostics = cdcMeaslesDiagnostics(bundle);
  check(
    bundle.datasets[0].localOnly === localOnly,
    "bundle publication scope mismatch",
  );
  const baseCatalog = baseline.files[DISEASE_CATALOG_PATH];
  const basePaths = publishedSnapshotPaths(baseCatalog, baseline.files);
  const current = baseCatalog.diseases.find(({ id }) => id === "measles");
  check(
    current?.resources.map === "measles.json" &&
      current.resources.details === "measles-details.json" &&
      current.metrics.length === 1 &&
      current.metrics[0].id === "measles_provisional_reported_cases" &&
      basePaths.length === Object.keys(baseline.files).length,
    "expected the national-only Measles release baseline",
  );
  const nationalMap = baseline.files[current.resources.map];
  const nationalDetails = baseline.files[current.resources.details];
  check(
    nationalMap.localOnly === false &&
      nationalDetails.localOnly === false &&
      nationalMap.regionalObservations === undefined &&
      nationalMap.regionalCoverage === undefined &&
      !Object.hasOwn(nationalMap.sourceProfiles, metadata.source.id) &&
      !Object.hasOwn(nationalDetails.sourceProfiles, metadata.source.id),
    "baseline already contains regional or private data",
  );

  const series = new Map(bundle.series.map((s) => [s.id, s]));
  const locations = new Map(bundle.locations.map((l) => [l.id, l]));
  const details = { ...nationalDetails.observations };
  const regionalObservations = [];
  for (const row of bundle.observations) {
    const location = locations.get(series.get(row.seriesId).locationId);
    // A null areaId is deliberate: the two NY reporting jurisdictions do not
    // represent the full-state polygon. Keep their observations/detail IDs.
    const areaId = location.externalCodes.subdivision ?? null;
    const detailId = `regional:${location.id}`;
    check(!Object.hasOwn(details, detailId), "duplicate regional detail ID");
    const geography = {
      countryCode: "USA",
      countryName: locations.get(location.parentId).name,
      locationName: location.name,
      areaId,
      observedLocationLevel: "subnational",
      observedLocationId: location.id,
      metricId,
    };
    details[detailId] = { ...row, ...geography, source: metadata.source };
    regionalObservations.push([
      location.id,
      {
        ...geography,
        period: row.period,
        value: row.value,
        status: row.status,
        provisional: row.provisional,
        qualityFlags: row.qualityFlags,
        sourceId: metadata.source.id,
        detailId,
      },
    ]);
  }

  const regionalPeriod = bundle.observations[0].period;
  const map = {
    ...nationalMap,
    localOnly,
    regionalObservations,
    // National coverage and period stay unchanged. This separate region scope
    // allows the visualization to use a different legend without mixing counts.
    regionalCoverage: {
      USA: {
        metricId,
        period: regionalPeriod,
        sourceId: metadata.source.id,
        jurisdictionReports: diagnostics.jurisdictions,
        mappedReports: diagnostics.mappedReports,
        mappedZeros: diagnostics.mappedZeros,
        unmappedReports: diagnostics.unmappedReports,
      },
    },
    sourceProfiles: {
      ...nationalMap.sourceProfiles,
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
  };
  const files = {
    ...baseline.files,
    [current.resources.map]: map,
    [current.resources.details]: {
      ...nationalDetails,
      localOnly,
      observations: details,
      sourceProfiles: {
        ...nationalDetails.sourceProfiles,
        [metadata.source.id]: {
          source: metadata.source,
          sourceDataAsOf: metadata.sourceDataAsOf,
          retrievedOn: metadata.retrievedOn,
          periodEvidence: metadata.periodEvidence,
          reuseReview: metadata.reuseReview,
        },
      },
    },
  };
  const catalog = buildDiseaseCatalog(
    files,
    baseCatalog.diseases.map(({ id, resources }) => ({ id, resources })),
    [...baseline.bundles, bundle],
  );
  const candidateEntry = catalog.diseases.find(({ id }) => id === "measles");
  check(
    equal(candidateEntry.metrics.map(({ id }) => id).sort(), [
      metricId,
      "measles_provisional_reported_cases",
    ]) &&
      equal(candidateEntry.resources, current.resources) &&
      equal(
        catalog.diseases.filter(({ id }) => id !== "measles"),
        baseCatalog.diseases.filter(({ id }) => id !== "measles"),
      ),
    "unexpected catalog changes",
  );
  files[DISEASE_CATALOG_PATH] = catalog;
  const paths = publishedSnapshotPaths(catalog, files);
  const changed = new Set([
    DISEASE_CATALOG_PATH,
    current.resources.map,
    current.resources.details,
  ]);
  check(
    equal(paths, basePaths) &&
      paths.every(
        (path) => changed.has(path) || equal(files[path], baseline.files[path]),
      ),
    "baseline resources changed",
  );
  return {
    localOnly,
    files: Object.fromEntries(paths.map((path) => [path, files[path]])),
    bundles: [...baseline.bundles, bundle],
    summary: {
      baselineResources: basePaths.length,
      candidateResources: paths.length,
      existingUnchangedPayloads: basePaths.length - changed.size,
      unchangedNationalRows: nationalMap.observations.length,
      regionalRows: regionalObservations.length,
      mappedReports: diagnostics.mappedReports,
      mappedZeros: diagnostics.mappedZeros,
      unmappedReports: diagnostics.unmappedReports,
      regionalPeriod,
      metrics: candidateEntry.metrics.map(({ id }) => id),
    },
  };
}
