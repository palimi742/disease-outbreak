import { seriesIdentity, acceptBundle } from "./contracts.js";

const configs = {
  who: ["who-flunet", "WHO", "ISO", "influenza_test_positivity"],
  cdc: ["cdc-clinical", "CDC", "MMWR", "influenza_test_positivity"],
  phac: [
    "phac-fluwatch",
    "PHAC",
    "PHAC surveillance",
    "influenza_test_positivity",
  ],
  mexico: [
    "dge-usmer",
    "Mexico DGE",
    "DGE onset week",
    "influenza_confirmed_share_classified_usmer",
  ],
};
// Non-cryptographic content fingerprint namespaces legacy runs; SHA-256 remains unknown.
function fingerprint(input) {
  let a = 2166136261,
    b = 3335557771;
  for (const char of JSON.stringify(input)) {
    a = Math.imul(a ^ char.charCodeAt(0), 16777619);
    b = Math.imul(b ^ char.charCodeAt(0), 2246822519);
  }
  return `${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}`;
}
const addDays = (date, count) =>
  new Date(Date.parse(date) + count * 86400000).toISOString().slice(0, 10);

// Pure adaptation: legacy rows are kept intact for existing selection and detail views.
export function adaptInfluenza(input, provider) {
  const [id, publisher, calendar, metricId] = configs[provider];
  const definitionId = `${id}:definition:1`;
  const runId = `${id}:legacy-${fingerprint(input)}:adapter-1`;
  const locations = new Map(),
    series = new Map();
  const dataset = {
    id,
    sourceId: id,
    diseaseId: "influenza",
    metricIds: [metricId],
    coverage: provider === "who" ? "global/national" : "national/subnational",
    refreshPolicy: "manual snapshot",
    dimensions: ["surveillanceSource", "patientSetting"],
  };
  const observations = input.observations.map((row, i) => {
    const countryId = `country:${row.countryCode}`;
    locations.set(countryId, {
      id: countryId,
      name: row.countryName ?? row.countryCode,
      level: "country",
      parentId: null,
      externalCodes: { iso3: row.countryCode },
    });
    // CDC New York excludes NYC; retain a distinct location identity.
    const providerArea =
      row.areaId ?? (row.areaName ? `unmapped:${row.areaName}` : null);
    const locationId = providerArea
      ? `${id}:${providerArea}${row.geographyNote ? ":partial" : ""}`
      : countryId;
    if (providerArea)
      locations.set(locationId, {
        id: locationId,
        name: row.areaName,
        level: "subnational",
        parentId: countryId,
        externalCodes: { provider: providerArea },
        geographyNote: row.geographyNote ?? null,
      });
    const dimensions =
      provider === "who"
        ? { surveillanceSource: row.surveillanceSource }
        : provider === "mexico"
          ? { patientSetting: row.patientSetting }
          : {};
    const s = {
      datasetId: id,
      diseaseId: "influenza",
      metricId,
      locationId,
      definitionId,
      dimensions,
    };
    s.id = seriesIdentity(s);
    series.set(s.id, s);
    const start = row.periodStart ?? row.weekStart;
    const valid = row.status === "valid";
    const denominator = row.denominatorValue ?? row.classified ?? null;
    const numerator = row.detections ?? row.confirmed ?? null;
    const observation = {
      schemaVersion: 1,
      id: `${runId}:${i}`,
      seriesId: s.id,
      period: {
        start,
        end: row.periodEnd ?? addDays(start, 6),
        granularity: "week",
        aggregation: "interval",
        dateBasis: provider === "mexico" ? "onset" : "unspecified",
        calendar: row.weekSystem ?? calendar,
        year: row.isoYear ?? row.year ?? null,
        week: row.isoWeek ?? row.week ?? null,
      },
      value: valid ? (row.positivity ?? row.value) : null,
      status: valid
        ? "reported"
        : /invalid|conflict/.test(row.status)
          ? "invalid"
          : "missing",
      provisional: provider === "mexico" ? true : null,
      components: {
        numerator: {
          value: numerator,
          unit:
            provider === "mexico" ? "confirmed_cases" : "positive_specimens",
        },
        denominator: {
          value: denominator,
          unit: provider === "mexico" ? "classified_cases" : "tested_specimens",
        },
        denominatorMethod:
          row.denominatorMethod ??
          (provider === "mexico" ? "confirmed_plus_negative" : null),
      },
      provenance: {
        ingestionRunId: runId,
        sourceRecordLocator: `observations[${i}]`,
        valueOrigin: provider === "cdc" ? "source_reported" : "legacy_snapshot",
        calculationVersion: null,
        legacyStatus: row.status,
        reportedValue: row.reportedPositivity ?? null,
      },
      qualityFlags: [
        row.denominatorMismatch && "denominator_mismatch",
        row.smallSample && "small_sample",
        row.geographyNote && "partial_geography",
      ].filter(Boolean),
      sourceDetails: { ...row },
    };
    return observation;
  });
  return {
    schemaVersion: 1,
    sources: [
      {
        id,
        publisher,
        landingUrl: input.source.url,
        attribution: input.source.name,
        termsUrl: null,
      },
    ],
    datasets: [dataset],
    locations: [...locations.values()],
    definitions: [
      {
        id: definitionId,
        version: 1,
        caseClassification:
          provider === "mexico"
            ? input.formula
            : "Influenza-positive surveillance specimens",
        surveillanceSetting: provider,
        populationScope:
          input.scope ??
          input.metric?.caveat ??
          "Source surveillance population; not population prevalence",
        methodology:
          input.metric?.formula ??
          input.formula ??
          "Source snapshot positivity",
      },
    ],
    series: [...series.values()],
    runs: [
      {
        id: runId,
        datasetId: id,
        retrievedAt: input.source.retrievedOn ?? null,
        sourcePublishedAt: input.source.pageUpdatedOn ?? null,
        artifactHash: null,
        artifactReference: `src/data/surveillance/${provider === "who" ? "influenza" : provider === "mexico" ? "mexico-influenza" : `${provider}-influenza`}.json`,
        adapterVersion: "1",
        status: "legacy",
        acceptedAt: null,
      },
    ],
    observations,
  };
}

// Enrich serving rows without changing value fields, ordering, or fallback policy.
export function withSharedInfluenza(input, provider) {
  const bundle = acceptBundle(adaptInfluenza(input, provider));
  return {
    ...input,
    shared: bundle,
    observations: input.observations.map((row, index) => ({
      ...row,
      shared: bundle.observations[index],
    })),
  };
}
