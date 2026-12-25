import { metrics } from "./catalog.js";
import { acceptBundle, seriesIdentity } from "./contracts.js";

const metricId = "measles_cdc_confirmed_resident_cases";
const groups = ["2024", "2025", "2026", "Cases in the last 4 weeks"];
const columns = ["geography", "year", "cases_calendar_year", "cases_2026"];
const count = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(Number(value))
  )
    throw new Error("Invalid or missing CDC measles count");
  return Number(value);
};

export function adaptCdcMeasles(raw, metadata, geometry) {
  if (
    metadata.year !== 2026 ||
    metadata.reuseReview?.status !== "local_preparation_only" ||
    metadata.reuseReview.publicRedistributionCleared !== false ||
    !/^[a-f0-9]{64}$/.test(metadata.artifacts?.[0]?.sha256 ?? "") ||
    raw.general?.introText !== metadata.cutoffLabel ||
    raw.dataFileName !== metadata.dataFileName ||
    !Array.isArray(raw.data) ||
    raw.data.length !== 208
  )
    throw new Error("Unexpected CDC measles acquisition or provenance");

  const stateCodes = new Map(
    geometry.objects.regions.geometries
      .filter((g) => g.properties.adm0_a3 === "USA")
      .map((g) => [g.properties.name, g.id]),
  );
  if (
    stateCodes.size !== 51 ||
    new Set(stateCodes.values()).size !== 51 ||
    stateCodes.get("New York") !== "US-NY" ||
    stateCodes.has("New York City")
  )
    throw new Error("Unexpected CDC measles geography crosswalk");

  const names = new Set([...stateCodes.keys(), "New York City"]);
  const keys = new Set();
  for (const row of raw.data) {
    if (
      !columns.every((key) => Object.hasOwn(row, key)) ||
      !groups.includes(row.year) ||
      !names.has(row.geography)
    )
      throw new Error("Unexpected CDC measles row schema or geography");
    const key = `${row.year}:${row.geography}`;
    if (keys.has(key))
      throw new Error("Duplicate CDC measles jurisdiction/year");
    keys.add(key);
  }

  // CDC assigns cases to rash-onset epidemiological years. Week 1 of
  // 2026 starts January 4; the upper bound is the reporting cutoff,
  // not a guarantee of complete onset coverage through that date.
  const period = {
    start: "2026-01-04",
    end: metadata.sourceDataAsOf,
    granularity: "irregular",
    aggregation: "year_to_date",
    dateBasis: "onset",
    calendar: "CDC epidemiological year; reporting cutoff",
    year: 2026,
  };
  if (metadata.sourceDataAsOf !== "2026-12-17")
    throw new Error("Unexpected CDC measles reporting cutoff");

  const id = metadata.datasetId;
  const artifact = metadata.artifacts[0];
  const runId = `${id}:${artifact.sha256}:adapter-1`;
  const parentId = "country:USA";
  const locations = [
    {
      id: parentId,
      name: "United States of America",
      level: "country",
      parentId: null,
      externalCodes: { iso3: "USA" },
    },
  ];
  const definitions = [];
  const series = [];
  const observations = [];
  for (const [index, row] of raw.data.entries()) {
    if (row.year !== "2026") continue;
    const value = count(row.cases_calendar_year);
    if (value !== count(row.cases_2026))
      throw new Error("CDC measles duplicate count columns disagree");

    const name = row.geography;
    const partial = name === "New York";
    const city = name === "New York City";
    const areaId = partial || city ? null : stateCodes.get(name);
    const locationId = partial
      ? "cdc-measles:ny-excluding-nyc"
      : city
        ? "cdc-measles:nyc"
        : areaId;
    const scope = partial ? "New York State excluding New York City" : name;
    const definitionId = `${id}:${locationId}:definition:1`;
    locations.push({
      id: locationId,
      name: scope,
      level: "subnational",
      parentId,
      externalCodes: {
        iso3: "USA",
        cdcJurisdiction: name,
        ...(areaId ? { subdivision: areaId } : {}),
      },
    });
    definitions.push({
      id: definitionId,
      version: 1,
      caseClassification: metrics[metricId].definition,
      surveillanceSetting: "Jurisdiction surveillance notifications to CDC",
      populationScope: `US residents in ${scope}; excludes international visitors`,
      methodology:
        "Preserve the exact CDC jurisdiction count; no geographic aggregation.",
    });
    const stream = {
      datasetId: id,
      diseaseId: "measles",
      metricId,
      locationId,
      definitionId,
      dimensions: {},
    };
    stream.id = seriesIdentity(stream);
    series.push(stream);
    observations.push({
      schemaVersion: 1,
      id: `${runId}:data:${index}`,
      seriesId: stream.id,
      period,
      value,
      status: "reported",
      provisional: true,
      components: null,
      provenance: {
        ingestionRunId: runId,
        sourceRecordLocator: `data[${index}]`,
        valueOrigin: "source_reported",
        calculationVersion: null,
        periodEvidence: metadata.periodEvidence,
      },
      qualityFlags: [
        "reporting_completeness_unknown",
        "cutoff_is_notification_date",
        ...(value === 0 ? ["literal_source_zero"] : []),
        ...(partial ? ["partial_geography"] : []),
        ...(city ? ["no_matching_map_geometry"] : []),
      ],
      sourceDetails: Object.fromEntries(columns.map((key) => [key, row[key]])),
    });
  }
  if (observations.length !== 52)
    throw new Error("Incomplete CDC measles 2026 group");

  return acceptBundle({
    schemaVersion: 1,
    sources: [metadata.source],
    datasets: [
      {
        id,
        sourceId: metadata.source.id,
        diseaseId: "measles",
        metricIds: [metricId],
        coverage: "US resident jurisdiction reports; no national observation",
        refreshPolicy: "Pinned manual CDC export",
        dimensions: [],
        license: metadata.source.license,
        attribution: metadata.source.attribution,
        localOnly: true,
      },
    ],
    locations,
    definitions,
    series,
    runs: [
      {
        id: runId,
        datasetId: id,
        retrievedAt: null,
        retrievedOn: metadata.retrievedOn,
        sourcePublishedAt: null,
        sourceDataAsOf: metadata.sourceDataAsOf,
        artifactReference: artifact.path,
        artifactHash: artifact.sha256,
        adapterVersion: "1",
        status: "validated_local_candidate",
      },
    ],
    observations,
  });
}

export function cdcMeaslesDiagnostics(bundle) {
  const locations = new Map(bundle.locations.map((l) => [l.id, l]));
  const streams = new Map(bundle.series.map((s) => [s.id, s]));
  const mapped = bundle.observations.filter(
    (r) =>
      locations.get(streams.get(r.seriesId).locationId).externalCodes
        .subdivision,
  );
  return {
    jurisdictions: bundle.observations.length,
    positiveReports: bundle.observations.filter((r) => r.value > 0).length,
    explicitZeros: bundle.observations.filter((r) => r.value === 0).length,
    residentTotal: bundle.observations.reduce((sum, r) => sum + r.value, 0),
    mappedReports: mapped.length,
    mappedZeros: mapped.filter((r) => r.value === 0).length,
    unmappedReports: bundle.observations.length - mapped.length,
  };
}
