import { acceptBundle, seriesIdentity } from "./contracts.js";
const DAY = 86400000;
const date = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const iso = (time) => new Date(time).toISOString().slice(0, 10);

export function whoDenguePeriod(row) {
  if (
    !date(row.START_DATE) ||
    !Number.isInteger(row.YEAR) ||
    !Number.isInteger(row.DATE_NUM)
  )
    throw new Error("Invalid WHO dengue period labels");
  const start = row.START_DATE,
    time = Date.parse(start),
    day = new Date(time).getUTCDay();
  if (row.DATE_TYPE === "month") {
    if (
      start !== `${row.YEAR}-${String(row.DATE_NUM).padStart(2, "0")}-01` ||
      row.DATE_NUM < 1 ||
      row.DATE_NUM > 12
    )
      throw new Error("WHO month labels disagree with START_DATE");
    return {
      start,
      end: iso(Date.UTC(row.YEAR, row.DATE_NUM, 0)),
      granularity: "month",
      aggregation: "interval",
      dateBasis: "unspecified",
      calendar: "Gregorian",
      year: row.YEAR,
      month: row.DATE_NUM,
    };
  }
  if (!["isoweek", "epiweek"].includes(row.DATE_TYPE))
    throw new Error(`Unsupported WHO DATE_TYPE: ${row.DATE_TYPE}`);
  const weekDay = row.DATE_TYPE === "isoweek" ? 1 : 0;
  const jan4 = new Date(Date.UTC(row.YEAR, 0, 4));
  const first = jan4.getTime() - ((jan4.getUTCDay() - weekDay + 7) % 7) * DAY;
  const next4 = new Date(Date.UTC(row.YEAR + 1, 0, 4));
  const next = next4.getTime() - ((next4.getUTCDay() - weekDay + 7) % 7) * DAY;
  if (
    day !== weekDay ||
    row.DATE_NUM < 1 ||
    first + (row.DATE_NUM - 1) * 7 * DAY >= next ||
    time !== first + (row.DATE_NUM - 1) * 7 * DAY
  )
    throw new Error("WHO week labels disagree with START_DATE");
  return {
    start,
    end: iso(time + 6 * DAY),
    granularity: "week",
    aggregation: "interval",
    dateBasis: "unspecified",
    calendar:
      row.DATE_TYPE === "isoweek"
        ? "ISO"
        : "WHO source epiweek (Sunday–Saturday)",
    year: row.YEAR,
    week: row.DATE_NUM,
  };
}

export function adaptWhoDengue(raw, metadata) {
  if (
    !Array.isArray(raw.value) ||
    raw["@odata.nextLink"] ||
    raw.value.length >= 100000 ||
    raw.value.length !== metadata.recordCount
  )
    throw new Error("Incomplete WHO dengue export");
  if (
    !metadata.accepted ||
    metadata.reuseReview?.status !== "cleared_public_health_display" ||
    !metadata.acceptedAt ||
    !metadata.artifactHash ||
    !date(metadata.sourceDataAsOf)
  )
    throw new Error("WHO dengue source acceptance is incomplete");
  const id = metadata.datasetId,
    runId = `${id}:${metadata.artifactHash}:adapter-1`;
  const locations = new Map(),
    definitions = new Map(),
    series = new Map();
  const observations = raw.value.map((row, index) => {
    if (
      !/^[A-Z]{3}$/.test(row.ISO3) ||
      !row.COUNTRY ||
      row.YEAR !== metadata.year ||
      !["AFR", "AMR", "EMR", "EUR", "SEAR", "WPR"].includes(row.WHO_REGION)
    )
      throw new Error(`Invalid WHO geography/year at row ${index}`);
    const period = whoDenguePeriod(row);
    if (row.CASES !== null && (!Number.isInteger(row.CASES) || row.CASES < 0))
      throw new Error(`Invalid WHO CASES at row ${index}`);
    const locationId = `country:${row.ISO3}`,
      definitionId = `${id}:${row.ISO3}:definition:1`;
    locations.set(locationId, {
      id: locationId,
      name: row.COUNTRY,
      level: "country",
      parentId: null,
      externalCodes: { iso3: row.ISO3, whoRegion: row.WHO_REGION },
    });
    definitions.set(definitionId, {
      id: definitionId,
      version: 1,
      caseClassification: metadata.definition,
      surveillanceSetting:
        "Country reporting to WHO Global dengue surveillance",
      populationScope: row.COUNTRY,
      methodology:
        "WHO CASES field for the source reporting interval; national definitions vary.",
    });
    const s = {
      datasetId: id,
      diseaseId: "dengue",
      metricId: "dengue_reported_cases",
      locationId,
      definitionId,
      dimensions: { reportingCalendar: row.DATE_TYPE },
    };
    s.id = seriesIdentity(s);
    series.set(s.id, s);
    return {
      schemaVersion: 1,
      id: `${runId}:${index}`,
      seriesId: s.id,
      period,
      value: row.CASES,
      status: row.CASES === null ? "missing" : "reported",
      provisional: null,
      components: null,
      provenance: {
        ingestionRunId: runId,
        sourceRecordLocator: `value[${index}]`,
        valueOrigin: "source_reported",
        calculationVersion: null,
        periodEvidence: metadata.periodEvidence,
      },
      qualityFlags: ["calendar_derived_end"],
      sourceDetails: { ...row },
    };
  });
  return acceptBundle({
    schemaVersion: 1,
    sources: [metadata.source],
    datasets: [
      {
        id,
        sourceId: metadata.source.id,
        diseaseId: "dengue",
        metricIds: ["dengue_reported_cases"],
        coverage: "Global; only records reported to WHO",
        refreshPolicy: "Manual API snapshot",
        dimensions: ["reportingCalendar"],
        license: metadata.source.license,
        attribution: metadata.source.attribution,
      },
    ],
    locations: [...locations.values()],
    definitions: [...definitions.values()],
    series: [...series.values()],
    runs: [
      {
        id: runId,
        datasetId: id,
        retrievedAt: metadata.retrievedAt,
        sourcePublishedAt: metadata.sourcePublishedAt,
        artifactReference: metadata.artifactReference,
        artifactHash: metadata.artifactHash,
        adapterVersion: "1",
        status: "accepted",
        acceptedAt: metadata.acceptedAt,
      },
    ],
    observations,
  });
}

// Select the latest closed source interval, including a null/missing result.
// Never sum weeks into months or substitute confirmed cases or a different provider.
export function latestWhoDengue(bundle, granularity, asOf) {
  if (!["week", "month"].includes(granularity) || !date(asOf))
    throw new Error("Invalid WHO dengue selection");
  const series = new Map(bundle.series.map((s) => [s.id, s]));
  const selected = new Map();
  for (const row of bundle.observations) {
    if (row.period.granularity !== granularity || row.period.end > asOf)
      continue;
    const code = series.get(row.seriesId).locationId;
    const previous = selected.get(code);
    if (!previous || row.period.end > previous.period.end)
      selected.set(code, row);
    else if (row.period.end === previous.period.end && row.id !== previous.id)
      throw new Error("Conflicting latest WHO dengue records");
  }
  return [...selected.values()];
}
