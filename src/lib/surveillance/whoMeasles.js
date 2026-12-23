import { metrics } from "./catalog.js";
import { acceptBundle, seriesIdentity } from "./contracts.js";

export const WHO_MEASLES_HEADERS = [
  "Region",
  "Country",
  "ISO3",
  "Year",
  "Month",
  "Measles \nsuspect",
  "Measles \nclinical",
  "Measles \nepi-linked",
  "Measles \nlab-confirmed",
  "Measles \ntotal",
  "Rubella \nclinical",
  "Rubella \nepi-linked",
  "Rubella \nlab-confirmed",
  "Rubella\nTotal",
  "Discarded",
];

const metricId = "measles_provisional_reported_cases";
const regions = new Set(["AFR", "AMR", "EMR", "EUR", "SEAR", "WPR"]);
const iso = (time) => new Date(time).toISOString().slice(0, 10);

export function whoMeaslesPeriod(year, month) {
  if (
    typeof year !== "string" ||
    !/^20\d{2}$/.test(year) ||
    typeof month !== "string" ||
    !/^(0[1-9]|1[0-2])$/.test(month) ||
    Number(year) < 2012
  )
    throw new Error("Invalid WHO measles onset month");
  const y = Number(year);
  const m = Number(month);
  return {
    start: `${year}-${month}-01`,
    end: iso(Date.UTC(y, m, 0)),
    granularity: "month",
    aggregation: "interval",
    dateBasis: "onset",
    calendar: "Gregorian",
    year: y,
    month: m,
  };
}

// Convert the published lexical integer, not an estimate or derived total.
function count(value) {
  if (value === null) return null;
  if (
    typeof value !== "string" ||
    !/^-?\d+$/.test(value) ||
    !Number.isSafeInteger(Number(value))
  )
    throw new Error("Invalid WHO measles count");
  return Number(value);
}

export function adaptWhoMeasles(raw, metadata, countryCodes) {
  if (
    !Array.isArray(raw.headers) ||
    JSON.stringify(raw.headers) !== JSON.stringify(WHO_MEASLES_HEADERS) ||
    !Array.isArray(raw.rows) ||
    raw.rows.length !== metadata.recordCount
  )
    throw new Error("Unexpected WHO measles workbook structure or row count");
  if (
    metadata.reuseReview?.status !== "local_preparation_only" ||
    metadata.reuseReview.publicRedistributionCleared !== false ||
    !/^\d{4}-\d{2}-\d{2}$/.test(metadata.sourceDataAsOf) ||
    !/^[a-f0-9]{64}$/.test(metadata.artifacts?.[0]?.sha256 ?? "")
  )
    throw new Error("Missing local-only WHO measles provenance");
  const id = metadata.datasetId;
  const artifact = metadata.artifacts[0];
  const runId = `${id}:${artifact.sha256}:adapter-1`;
  const locations = new Map();
  const definitions = new Map();
  const series = new Map();
  const keys = new Set();
  const observations = raw.rows.map(({ rowNumber, cells }, index) => {
    if (
      rowNumber !== index + 2 ||
      !Array.isArray(cells) ||
      cells.length !== WHO_MEASLES_HEADERS.length
    )
      throw new Error("Unexpected source row location");
    const [region, country, code, year, month] = cells;
    if (
      !regions.has(region) ||
      typeof country !== "string" ||
      !country.trim() ||
      !countryCodes.has(code)
    )
      throw new Error(`Invalid WHO measles geography at WEB row ${rowNumber}`);
    const period = whoMeaslesPeriod(year, month);
    if (period.start > metadata.sourceDataAsOf || period.year > metadata.year)
      throw new Error(`Future WHO measles period at WEB row ${rowNumber}`);
    const key = `${code}:${year}:${month}`;
    if (keys.has(key)) throw new Error(`Duplicate WHO measles record: ${key}`);
    keys.add(key);

    const counts = cells.slice(5).map(count);
    const [suspected, clinical, epi, lab, total] = counts;
    const classifications = [clinical, epi, lab];
    if (
      (total === null && classifications.some((v) => v !== null)) ||
      (total !== null &&
        (classifications.some((v) => v === null) ||
          clinical + epi + lab !== total))
    )
      throw new Error(
        `Measles classifications disagree at WEB row ${rowNumber}`,
      );
    const negative = [suspected, ...classifications, total].some(
      (v) => v !== null && v < 0,
    );
    if (negative && period.year === metadata.year)
      throw new Error(
        `Negative current-year WHO measles count at WEB row ${rowNumber}`,
      );
    const status = negative
      ? "invalid"
      : total === null
        ? "missing"
        : "reported";
    const locationId = `country:${code}`;
    const definitionId = `${id}:${code}:definition:1`;
    const previous = locations.get(locationId);
    if (
      previous &&
      (previous.name !== country || previous.externalCodes.whoRegion !== region)
    )
      throw new Error(`Conflicting WHO geography for ${code}`);
    locations.set(locationId, {
      id: locationId,
      name: country,
      level: "country",
      parentId: null,
      externalCodes: { iso3: code, whoRegion: region },
    });
    definitions.set(definitionId, {
      id: definitionId,
      version: 1,
      caseClassification: metrics[metricId].definition,
      surveillanceSetting: "National surveillance reporting to WHO",
      populationScope: country,
      methodology: "Use the existing source total without modifying the count.",
    });
    const s = {
      datasetId: id,
      diseaseId: "measles",
      metricId,
      locationId,
      definitionId,
      dimensions: {},
    };
    s.id = seriesIdentity(s);
    series.set(s.id, s);
    return {
      schemaVersion: 1,
      id: `${runId}:WEB:${rowNumber}`,
      seriesId: s.id,
      period,
      value: status === "reported" ? total : null,
      status,
      provisional: true,
      components: null,
      provenance: {
        ingestionRunId: runId,
        sourceRecordLocator: `WEB!${rowNumber}`,
        valueOrigin: "source_reported",
        calculationVersion: null,
        periodEvidence: metadata.periodEvidence,
      },
      qualityFlags: [
        "calendar_derived_bounds",
        "reporting_completeness_unknown",
        ...(total === 0
          ? ["literal_source_zero_formal_reporting_unknown"]
          : []),
        ...(negative ? ["negative_source_count_quarantined"] : []),
        ...(period.end > metadata.sourceDataAsOf ? ["open_month"] : []),
      ],
      // Preserve the literal cell values, including blanks and historical negatives.
      sourceDetails: Object.fromEntries(
        WHO_MEASLES_HEADERS.map((header, i) => [header, cells[i]]),
      ),
    };
  });
  return acceptBundle({
    schemaVersion: 1,
    sources: [metadata.source],
    datasets: [
      {
        id,
        sourceId: metadata.source.id,
        diseaseId: "measles",
        metricIds: [metricId],
        coverage: "National monthly reports only",
        refreshPolicy: "Pinned manual workbook",
        dimensions: [],
        license: metadata.source.license,
        attribution: metadata.source.attribution,
        localOnly: true,
      },
    ],
    locations: [...locations.values()],
    definitions: [...definitions.values()],
    series: [...series.values()],
    runs: [
      {
        id: runId,
        datasetId: id,
        retrievedAt: null,
        retrievedOn: metadata.retrievedOn,
        sourcePublishedAt: metadata.sourcePublishedAt,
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

// One closed onset month for all countries; missing rows cannot be backfilled.
export function selectWhoMeaslesPreview(bundle, metadata, mappedCodes) {
  const { year, minimumMappedCoverage } = metadata.previewPolicy;
  if (
    year !== metadata.year ||
    !Number.isFinite(minimumMappedCoverage) ||
    minimumMappedCoverage <= 0 ||
    minimumMappedCoverage > 1
  )
    throw new Error("Invalid WHO measles preview policy");
  const series = new Map(bundle.series.map((s) => [s.id, s]));
  const current = bundle.observations.filter((r) => r.period.year === year);
  const mapped = (r) =>
    mappedCodes.has(series.get(r.seriesId).locationId.slice("country:".length));
  const reporters = new Set(
    current
      .filter((r) => r.status === "reported" && mapped(r))
      .map((r) => r.seriesId),
  );
  if (!reporters.size) throw new Error("No mapped WHO measles reporters");
  const coverage = Array.from({ length: 12 }, (_, i) => {
    const period = whoMeaslesPeriod(
      String(year),
      String(i + 1).padStart(2, "0"),
    );
    const rows = current.filter((r) => r.period.month === i + 1);
    const reported = rows.filter((r) => r.status === "reported");
    const mappedReported = reported.filter(mapped);
    return {
      period,
      closed: period.end <= metadata.sourceDataAsOf,
      countryRows: rows.length,
      reported: reported.length,
      zeros: reported.filter((r) => r.value === 0).length,
      mappedReported: mappedReported.length,
      mappedZeros: mappedReported.filter((r) => r.value === 0).length,
      coverageFraction: mappedReported.length / reporters.size,
    };
  });
  const selection = coverage.findLast(
    (m) => m.closed && m.coverageFraction >= minimumMappedCoverage,
  );
  if (!selection)
    throw new Error("No closed month meets local preview coverage");
  return {
    policy: metadata.previewPolicy,
    mappedReportersInYear: reporters.size,
    coverage,
    selection,
    // Includes unmapped source rows for review; no invented geography/observations.
    selectedObservationIds: current
      .filter((r) => r.period.start === selection.period.start)
      .map((r) => r.id),
  };
}
