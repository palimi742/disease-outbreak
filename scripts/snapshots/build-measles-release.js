import {
  acceptBundle,
  canonical,
} from "../../src/lib/surveillance/contracts.js";
import { whoMeaslesPeriod } from "../../src/lib/surveillance/whoMeasles.js";
import { buildMeaslesCandidate } from "./build-measles-candidate.js";

const metricId = "measles_provisional_reported_cases";
const sourceFields = ["Country", "ISO3", "Year", "Month", "Measles \ntotal"];
const equal = (a, b) => canonical(a) === canonical(b);
const check = (condition, message) => {
  if (!condition) throw new Error(`Invalid Measles release: ${message}`);
};

// This records the owner's interpretation, not a WHO clearance or an open license.
export const releaseReview = {
  status: "owner_accepted_extraction_interpretation",
  reviewedOn: "2026-12-24",
  writtenAuthorizationObtained: false,
  basis:
    "Owner accepts WHO dataset terms section 1 for faithful extraction and public-health display; the section 4 boundary is not independently resolved.",
  disclaimer:
    "Provisional source observations; WHO does not endorse this app. Completeness is unknown and data may be revised.",
};

export function selectMeaslesRelease(baseline, local, metadata, mappedCodes) {
  // The private builder revalidates selection, source rows and the baseline.
  const candidate = buildMeaslesCandidate(
    baseline,
    local,
    metadata,
    mappedCodes,
  );
  const original = local.archivedBundle;
  const selected = new Set(local.preview.selectedObservationIds);
  const observations = original.observations.filter((row) =>
    selected.has(row.id),
  );
  const seriesIds = new Set(observations.map((row) => row.seriesId));
  const series = original.series.filter((row) => seriesIds.has(row.id));
  const locationIds = new Set(series.map((row) => row.locationId));
  const definitionIds = new Set(series.map((row) => row.definitionId));
  const period = local.preview.selection.period;
  const run = original.runs[0];
  const runId = `${run.id}:selected-month:${period.start}:release-1`;
  const license = { id: "WHO-DATA-TERMS", url: metadata.source.termsUrl };
  const source = { ...metadata.source, license };
  const bundle = acceptBundle({
    schemaVersion: 1,
    sources: [source],
    datasets: [
      {
        ...original.datasets[0],
        localOnly: false,
        license,
        reuseReview: releaseReview,
      },
    ],
    locations: original.locations.filter((row) => locationIds.has(row.id)),
    definitions: original.definitions.filter((row) =>
      definitionIds.has(row.id),
    ),
    series,
    runs: [
      {
        ...run,
        id: runId,
        status: "validated_selected_extract",
        artifactReference: metadata.artifacts[0].url,
      },
    ],
    observations: observations.map((row) => ({
      ...row,
      id: `${runId}:${row.provenance.sourceRecordLocator}`,
      provenance: { ...row.provenance, ingestionRunId: runId },
      sourceDetails: Object.fromEntries(
        sourceFields.map((key) => [key, row.sourceDetails[key]]),
      ),
    })),
  });
  const coverage = {
    ...candidate.files["measles.json"].coverage,
    coveragePolicy: "selected_common_closed_month",
  };
  return { schemaVersion: 1, bundle, coverage, period };
}

// Normal builds consume only this selected extract, never the private archive.
export function buildMeaslesRelease(extract, metadata, mappedCodes) {
  const expected = metadata.expectedDiagnostics;
  const period = whoMeaslesPeriod(
    String(metadata.year),
    String(metadata.previewPolicy.expectedMonth).padStart(2, "0"),
  );
  const { bundle, coverage } = extract;
  acceptBundle(bundle);
  const [dataset] = bundle.datasets;
  const [source] = bundle.sources;
  const [run] = bundle.runs;
  check(
    extract.schemaVersion === 1 &&
      equal(extract.period, period) &&
      period.start === expected.selectedMonth &&
      period.end <= metadata.sourceDataAsOf &&
      bundle.datasets.length === 1 &&
      dataset.id === metadata.datasetId &&
      dataset.diseaseId === "measles" &&
      dataset.localOnly === false &&
      equal(dataset.metricIds, [metricId]) &&
      equal(dataset.reuseReview, releaseReview) &&
      bundle.sources.length === 1 &&
      equal(source, {
        ...metadata.source,
        license: { id: "WHO-DATA-TERMS", url: metadata.source.termsUrl },
      }) &&
      equal(dataset.license, source.license) &&
      dataset.sourceId === source.id &&
      bundle.runs.length === 1 &&
      run.status === "validated_selected_extract" &&
      run.id ===
        `${metadata.datasetId}:${metadata.artifacts[0].sha256}:adapter-1:selected-month:${period.start}:release-1` &&
      run.artifactHash === metadata.artifacts[0].sha256 &&
      run.artifactReference === metadata.artifacts[0].url &&
      run.retrievedOn === metadata.retrievedOn &&
      run.sourceDataAsOf === metadata.sourceDataAsOf,
    "release scope or provenance mismatch",
  );
  check(
    bundle.observations.length === expected.selectedCountryRows &&
      bundle.series.length === bundle.observations.length &&
      bundle.locations.length === bundle.observations.length &&
      bundle.definitions.length === bundle.observations.length,
    "unexpected selection or unused archive records",
  );
  const series = new Map(bundle.series.map((row) => [row.id, row]));
  const locations = new Map(bundle.locations.map((row) => [row.id, row]));
  const seen = new Set();
  const observations = [];
  const details = {};
  for (const row of bundle.observations) {
    const s = series.get(row.seriesId);
    const location = locations.get(s.locationId);
    const countryCode = location.externalCodes.iso3;
    const original = row.sourceDetails;
    const total = original["Measles \ntotal"];
    check(
      location.level === "country" &&
        location.id === `country:${countryCode}` &&
        !seen.has(countryCode) &&
        original.ISO3 === countryCode &&
        original.Country === location.name &&
        equal(Object.keys(original).sort(), [...sourceFields].sort()) &&
        original.Year === String(period.year) &&
        original.Month === String(period.month).padStart(2, "0") &&
        equal(row.period, period) &&
        row.provisional === true &&
        row.provenance.valueOrigin === "source_reported" &&
        /^WEB!\d+$/.test(row.provenance.sourceRecordLocator) &&
        row.provenance.ingestionRunId === run.id &&
        row.id === `${run.id}:${row.provenance.sourceRecordLocator}` &&
        ((row.status === "reported" &&
          typeof total === "string" &&
          /^\d+$/.test(total) &&
          Number.isSafeInteger(row.value) &&
          row.value === Number(total)) ||
          (row.status === "missing" && total === null && row.value === null)),
      `source count or scope mismatch for ${countryCode}`,
    );
    seen.add(countryCode);
    const detailId = location.id;
    const geography = {
      countryCode,
      countryName: location.name,
      observedLocationLevel: "country",
      observedLocationId: location.id,
      metricId,
    };
    details[detailId] = { ...row, ...geography, source };
    observations.push([
      countryCode,
      {
        ...geography,
        period: row.period,
        value: row.value,
        status: row.status,
        provisional: row.provisional,
        qualityFlags: row.qualityFlags,
        sourceId: source.id,
        detailId,
      },
    ]);
  }
  const reported = observations.filter(([, row]) => row.status === "reported");
  const mapped = reported.filter(([code]) => mappedCodes.has(code));
  check(
    equal(coverage, {
      reportingYear: metadata.year,
      sourceLocations: expected.countries,
      mappedReportersInYear: expected.mappedCurrentYearCountries,
      sourceRows: expected.selectedCountryRows,
      reportedLocations: reported.length,
      mappedReports: expected.selectedMappedReports,
      mappedZeros: expected.selectedMappedZeros,
      mappedCoverageFraction:
        mapped.length / expected.mappedCurrentYearCountries,
      coveragePolicy: "selected_common_closed_month",
      regionalCoverage: false,
    }) &&
      mapped.length === expected.selectedMappedReports &&
      mapped.filter(([, row]) => row.value === 0).length ===
        expected.selectedMappedZeros,
    "coverage mismatch",
  );
  const profile = {
    source,
    sourceDataAsOf: run.sourceDataAsOf,
    retrievedOn: run.retrievedOn,
    periodEvidence: metadata.periodEvidence,
    reuseReview: releaseReview,
  };
  return {
    bundle,
    map: {
      schemaVersion: 1,
      localOnly: false,
      period,
      observations,
      coverage,
      sourceProfiles: {
        [source.id]: {
          source: {
            id: source.id,
            publisher: source.publisher,
            landingUrl: source.landingUrl,
          },
          sourceDataAsOf: run.sourceDataAsOf,
          retrievedOn: run.retrievedOn,
        },
      },
    },
    details: {
      localOnly: false,
      sourceProfiles: { [source.id]: profile },
      observations: details,
    },
  };
}
