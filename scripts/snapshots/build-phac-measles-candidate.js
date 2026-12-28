import { canonical } from "../../src/lib/surveillance/contracts.js";
import { adaptPhacMeasles } from "../../src/lib/surveillance/phacMeasles.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";
import {
  buildDiseaseCatalog,
  DISEASE_CATALOG_PATH,
} from "./build-disease-catalog.js";

const metricId = "measles_phac_confirmed_probable_cases";
const equal = (a, b) => canonical(a) === canonical(b);
const check = (condition, message) => {
  if (!condition) throw new Error(`Invalid private PHAC candidate: ${message}`);
};

export function buildPhacMeaslesCandidate(
  baseline,
  local,
  metadata,
  raw,
  geometry,
) {
  const { bundle, diagnostics } = adaptPhacMeasles(raw, metadata, geometry);
  check(
    local.localOnly === true &&
      equal(local.metadata, metadata) &&
      equal(local.bundle, bundle) &&
      equal(local.diagnostics, diagnostics) &&
      equal(diagnostics, metadata.expectedDiagnostics),
    "prepared/source parity",
  );
  return composePhacMeasles(baseline, bundle, metadata, diagnostics, true);
}

export function composePhacMeasles(
  baseline,
  bundle,
  metadata,
  diagnostics,
  localOnly,
) {
  check(bundle.datasets[0].localOnly === localOnly, "bundle scope mismatch");
  const baseCatalog = baseline.files[DISEASE_CATALOG_PATH];
  const basePaths = publishedSnapshotPaths(baseCatalog, baseline.files);
  const entry = baseCatalog.diseases.find((d) => d.id === "measles");
  check(
    entry?.resources.map === "measles.json" &&
      entry.resources.details === "measles-details.json" &&
      equal(entry.metrics.map((m) => m.id).sort(), [
        "measles_cdc_confirmed_resident_cases",
        "measles_provisional_reported_cases",
      ]) &&
      basePaths.length === Object.keys(baseline.files).length,
    "expected published WHO and CDC baseline",
  );
  const map = baseline.files[entry.resources.map];
  const details = baseline.files[entry.resources.details];
  check(
    map.localOnly === false &&
      details.localOnly === false &&
      map.regionalCoverage?.USA &&
      !map.regionalCoverage.CAN &&
      map.regionalObservations.length === 52 &&
      !Object.hasOwn(map.sourceProfiles, metadata.source.id) &&
      !Object.hasOwn(details.sourceProfiles, metadata.source.id),
    "unexpected baseline coverage",
  );
  const detailRows = { ...details.observations };
  const regionalRows = [...map.regionalObservations];
  const streams = new Map(bundle.series.map((s) => [s.id, s]));
  const locations = new Map(bundle.locations.map((l) => [l.id, l]));
  for (const row of bundle.observations) {
    const location = locations.get(streams.get(row.seriesId).locationId);
    const areaId = location.externalCodes.subdivision;
    const detailId = `regional:${location.id}`;
    check(
      areaId === location.id &&
        /^CA-[A-Z]{2}$/.test(areaId) &&
        !Object.hasOwn(detailRows, detailId),
      "invalid or duplicate Canadian geography",
    );
    const geography = {
      countryCode: "CAN",
      countryName: "Canada",
      locationName: location.name,
      areaId,
      observedLocationLevel: "subnational",
      observedLocationId: location.id,
      metricId,
    };
    detailRows[detailId] = { ...row, ...geography, source: metadata.source };
    regionalRows.push([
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
  const period = bundle.observations[0].period;
  const profile = {
    sourceDataAsOf: metadata.sourceDataAsOf,
    retrievedOn: metadata.retrievedOn,
    sourceUpdate: metadata.sourceUpdate,
  };
  const files = {
    ...baseline.files,
    [entry.resources.map]: {
      ...map,
      localOnly,
      regionalObservations: regionalRows,
      regionalCoverage: {
        ...map.regionalCoverage,
        CAN: {
          metricId,
          period,
          sourceId: metadata.source.id,
          jurisdictionReports: diagnostics.jurisdictions,
          mappedReports: diagnostics.mappedReports,
          mappedZeros: diagnostics.mappedZeros,
          unmappedReports: diagnostics.unmappedReports,
        },
      },
      sourceProfiles: {
        ...map.sourceProfiles,
        [metadata.source.id]: {
          ...profile,
          source: {
            id: metadata.source.id,
            publisher: metadata.source.publisher,
            landingUrl: metadata.source.landingUrl,
          },
        },
      },
    },
    [entry.resources.details]: {
      ...details,
      localOnly,
      observations: detailRows,
      sourceProfiles: {
        ...details.sourceProfiles,
        [metadata.source.id]: {
          ...profile,
          source: metadata.source,
          periodEvidence: metadata.periodEvidence,
          reuseReview: metadata.reuseReview,
        },
      },
    },
  };
  const bundles = [...baseline.bundles, bundle];
  const catalog = buildDiseaseCatalog(
    files,
    baseCatalog.diseases.map(({ id, resources }) => ({ id, resources })),
    bundles,
  );
  const candidateEntry = catalog.diseases.find((d) => d.id === "measles");
  check(
    equal(
      candidateEntry.metrics.map((m) => m.id).sort(),
      [...entry.metrics.map((m) => m.id), metricId].sort(),
    ) &&
      equal(candidateEntry.resources, entry.resources) &&
      equal(
        catalog.diseases.filter((d) => d.id !== "measles"),
        baseCatalog.diseases.filter((d) => d.id !== "measles"),
      ),
    "unexpected catalog changes",
  );
  files[DISEASE_CATALOG_PATH] = catalog;
  const paths = publishedSnapshotPaths(catalog, files);
  const changed = new Set([
    DISEASE_CATALOG_PATH,
    entry.resources.map,
    entry.resources.details,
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
    files,
    bundles,
    summary: {
      baselineResources: basePaths.length,
      candidateResources: paths.length,
      existingUnchangedPayloads: paths.length - changed.size,
      unchangedNationalRows: map.observations.length,
      unchangedCdcRows: map.regionalObservations.length,
      phacRows: bundle.observations.length,
      mappedReports: diagnostics.mappedReports,
      mappedZeros: diagnostics.mappedZeros,
      regionalPeriod: period,
      metrics: candidateEntry.metrics.map((m) => m.id),
    },
  };
}
