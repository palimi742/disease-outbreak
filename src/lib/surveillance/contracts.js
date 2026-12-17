import { diseases, metrics } from "./catalog.js";

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
export const seriesIdentity = (series) =>
  canonical([
    series.datasetId,
    series.diseaseId,
    series.metricId,
    series.locationId,
    series.definitionId,
    series.dimensions,
  ]);
export const observationIdentity = (row) =>
  canonical([row.seriesId, row.period]);
const dateValid = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

// Validate a complete candidate before replacing any accepted serving snapshot.
export function validateBundle(bundle) {
  const errors = [];
  const index = (rows, name) => {
    const result = new Map();
    for (const row of rows) {
      if (!row.id || result.has(row.id))
        errors.push(`Duplicate/missing ${name} id: ${row.id}`);
      result.set(row.id, row);
    }
    return result;
  };
  const sources = index(bundle.sources, "source");
  const locations = index(bundle.locations, "location");
  const datasets = index(bundle.datasets, "dataset");
  const definitions = index(bundle.definitions, "definition");
  const runs = index(bundle.runs, "run");
  const series = index(bundle.series, "series");
  const seriesKeys = new Set();
  for (const source of sources.values())
    if (!source.publisher || !source.landingUrl || !source.attribution)
      errors.push(`Incomplete source: ${source.id}`);
  for (const definition of definitions.values())
    if (
      !definition.version ||
      !definition.caseClassification ||
      !definition.surveillanceSetting ||
      !definition.populationScope ||
      !definition.methodology
    )
      errors.push(`Incomplete definition: ${definition.id}`);
  for (const location of locations.values())
    if (
      !location.name ||
      !["country", "subnational"].includes(location.level) ||
      !location.externalCodes
    )
      errors.push(`Incomplete location: ${location.id}`);
  for (const location of locations.values())
    if (location.parentId && !locations.has(location.parentId))
      errors.push(`Unknown parent: ${location.id}`);
  for (const dataset of datasets.values())
    if (
      !sources.has(dataset.sourceId) ||
      !diseases[dataset.diseaseId] ||
      dataset.metricIds.some((id) => !metrics[id])
    )
      errors.push(`Invalid dataset references: ${dataset.id}`);
  for (const run of runs.values())
    if (
      !datasets.has(run.datasetId) ||
      !run.artifactReference ||
      !run.adapterVersion
    )
      errors.push(`Invalid run: ${run.id}`);
  for (const s of series.values()) {
    const d = datasets.get(s.datasetId);
    const key = seriesIdentity(s);
    if (seriesKeys.has(key)) errors.push(`Duplicate series identity: ${s.id}`);
    seriesKeys.add(key);
    if (
      !d ||
      !locations.has(s.locationId) ||
      !definitions.has(s.definitionId) ||
      !d.metricIds.includes(s.metricId) ||
      d.diseaseId !== s.diseaseId
    )
      errors.push(`Invalid series references: ${s.id}`);
    if (Object.keys(s.dimensions).some((key) => !d?.dimensions.includes(key)))
      errors.push(`Undeclared dimensions: ${s.id}`);
  }
  const revisions = new Set();
  index(bundle.observations, "observation");
  for (const row of bundle.observations) {
    const s = series.get(row.seriesId),
      metric = metrics[s?.metricId],
      run = runs.get(row.provenance.ingestionRunId);
    const identity = canonical([
      observationIdentity(row),
      row.provenance.ingestionRunId,
    ]);
    if (revisions.has(identity)) errors.push(`Duplicate revision: ${row.id}`);
    revisions.add(identity);
    if (!s || !metric || run?.datasetId !== s.datasetId) {
      errors.push(`Invalid observation references: ${row.id}`);
      continue;
    }
    const p = row.period;
    if (!dateValid(p.start) || !dateValid(p.end) || p.start > p.end)
      errors.push(`Unresolved/invalid period: ${row.id}`);
    if (
      !["week", "day", "month", "year", "irregular"].includes(p.granularity) ||
      !["interval", "year_to_date", "cumulative"].includes(p.aggregation) ||
      ![
        "onset",
        "diagnosis",
        "notification",
        "specimen_collection",
        "unspecified",
      ].includes(p.dateBasis) ||
      !p.calendar
    )
      errors.push(`Invalid period semantics: ${row.id}`);
    if (!["reported", "missing", "suppressed", "invalid"].includes(row.status))
      errors.push(`Invalid status: ${row.id}`);
    if (row.status !== "reported" && row.value !== null)
      errors.push(`Unavailable value must be null: ${row.id}`);
    if (row.status === "reported") {
      if (
        !Number.isFinite(row.value) ||
        row.value < 0 ||
        (metric.kind === "count" && !Number.isInteger(row.value)) ||
        (metric.kind === "proportion" && row.value > 100)
      )
        errors.push(`Invalid value: ${row.id}`);
      if (metric.componentsRequired) {
        const numerator = row.components?.numerator,
          denominator = row.components?.denominator;
        if (
          !(denominator?.value > 0) ||
          !Number.isFinite(numerator?.value) ||
          numerator.value < 0 ||
          numerator.value > denominator.value
        )
          errors.push(`Invalid components: ${row.id}`);
        const cases =
          s.metricId === "influenza_confirmed_share_classified_usmer";
        if (
          numerator?.unit !==
            (cases ? "confirmed_cases" : "positive_specimens") ||
          denominator?.unit !==
            (cases ? "classified_cases" : "tested_specimens")
        )
          errors.push(`Incompatible component units: ${row.id}`);
        if (
          Math.abs(row.value - (100 * numerator?.value) / denominator?.value) >
          0.02
        )
          errors.push(`Component ratio mismatch: ${row.id}`);
      }
      if (
        metric.kind === "rate" &&
        !definitions.get(s.definitionId)?.referencePopulation
      )
        errors.push(`Rate reference population missing: ${row.id}`);
    }
  }
  return errors;
}
export function acceptBundle(bundle) {
  const errors = validateBundle(bundle);
  if (errors.length) throw new Error(errors.slice(0, 10).join("\n"));
  return bundle;
}
