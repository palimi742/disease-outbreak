import { nationalMetricIds, detectionFields } from "./nationalCatalog.js";
import { metrics } from "./catalog.js";
import { acceptBundle, seriesIdentity, canonical } from "./contracts.js";
import { WHO_MEASLES_HEADERS, whoMeaslesPeriod } from "./whoMeasles.js";

function count(cell) {
  if (cell === null || cell === "") return null;
  if (
    typeof cell !== "string" ||
    !/^\d+$/.test(cell) ||
    !Number.isSafeInteger(Number(cell))
  )
    throw new Error("Invalid WHO count");
  return Number(cell);
}

export function rubellaRows({ headers, rows }, month = "09") {
  if (canonical(headers) !== canonical(WHO_MEASLES_HEADERS))
    throw new Error("Unexpected classification headers");
  return rows
    .filter(
      ({ cells }) =>
        cells[3] === "2026" && (month === null || cells[4] === month),
    )
    .map(({ cells, rowNumber }) => {
      const [, , code, year, month] = cells;
      const parts = cells.slice(10, 13).map(count);
      const value = count(cells[13]);
      if (
        value !== null &&
        (parts.some((v) => v === null) ||
          parts.reduce((a, b) => a + b, 0) !== value)
      )
        throw new Error("Rubella classifications disagree");
      return {
        code,
        name: cells[1],
        period: whoMeaslesPeriod(year, month),
        value,
        components: null,
        locator: "WEB!" + rowNumber,
        sourceDetails: Object.fromEntries(
          headers
            .map((k, i) => [k, cells[i]])
            .filter((entry, i) => i < 5 || (i >= 10 && i <= 13)),
        ),
      };
    });
}

export function rsvRows(rows) {
  return sentinelRows(rows, "rsv");
}
export function sentinelRows(rows, id) {
  return respiratoryRows(
    rows.filter(
      (r) =>
        r.ISO_WEEKSTARTDATE === "2026-11-23" && r.ORIGIN_SOURCE === "SENTINEL",
    ),
    id,
  );
}

const priorities = ["SENTINEL", "NONSENTINEL", "NOTDEFINED"];
export function latestReports(rows) {
  const selected = new Map(),
    unique = new Set();
  for (const row of rows) {
    const key = JSON.stringify([
      row.code,
      row.period.start,
      row.sourceDetails.ORIGIN_SOURCE,
    ]);
    if (unique.has(key))
      throw new Error("Conflicting country report: " + row.code);
    unique.add(key);
    if (row.value === null) continue;
    const prev = selected.get(row.code);
    if (
      !prev ||
      row.period.end > prev.period.end ||
      (row.period.end === prev.period.end &&
        priorities.indexOf(row.sourceDetails.ORIGIN_SOURCE) <
          priorities.indexOf(prev.sourceDetails.ORIGIN_SOURCE))
    )
      selected.set(row.code, row);
  }
  return [...selected.values()];
}

export function respiratoryRows(rows, id, skipInvalid = false) {
  const field = detectionFields[id];
  if (id !== "rsv" && !Object.hasOwn(detectionFields, id))
    throw new Error("Unknown FluNet field");
  const seen = new Set(),
    result = [];
  for (const row of rows) {
    const week = Number(row.ISO_WEEK);
    // The first ISO week of 2026 starts Monday, December 29, 2025.
    const day = (offset) =>
      new Date(Date.UTC(2025, 11, 29 + (week - 1) * 7 + offset))
        .toISOString()
        .slice(0, 10);
    if (
      row.ISO_YEAR !== "2026" ||
      !Number.isInteger(week) ||
      week < 1 ||
      week > 50 ||
      day(0) !== row.ISO_WEEKSTARTDATE ||
      !priorities.includes(row.ORIGIN_SOURCE)
    )
      throw new Error("Unexpected FluNet week or source");
    const key = canonical(row);
    if (seen.has(key)) continue;
    seen.add(key);
    const n = count(row[field ?? "RSV"]);
    const d = field ? null : count(row.RSV_PROCESSED);
    if (n !== null && d !== null && n > d) {
      if (skipInvalid) continue;
      throw new Error("RSV detections exceed specimens");
    }
    const valid = n !== null && d > 0;
    const code = row.COUNTRY_CODE;
    result.push({
      code,
      name: row.COUNTRY_AREA_TERRITORY,
      period: {
        start: row.ISO_WEEKSTARTDATE,
        end: day(6),
        year: 2026,
        week,
        calendar: "ISO-8601",
        granularity: "week",
        aggregation: "interval",
        dateBasis: "unspecified",
      },
      value: field ? n : valid ? (100 * n) / d : null,
      components: valid
        ? {
            numerator: { value: n, unit: "positive_specimens" },
            denominator: { value: d, unit: "tested_specimens" },
          }
        : null,
      locator: [code, row.ISO_WEEKSTARTDATE, row.ORIGIN_SOURCE].join(":"),
      sourceDetails: {
        ...(field
          ? { [field]: row[field] }
          : { RSV: row.RSV, RSV_PROCESSED: row.RSV_PROCESSED }),
        ORIGIN_SOURCE: row.ORIGIN_SOURCE,
        COUNTRY_CODE: code,
        ISO_WEEKSTARTDATE: row.ISO_WEEKSTARTDATE,
      },
    });
  }
  return result;
}

export function nationalBundle(
  diseaseId,
  rows,
  { source, artifact, retrievedOn },
  codes,
) {
  const rsv = diseaseId === "rsv";
  if (!Object.hasOwn(nationalMetricIds, diseaseId))
    throw new Error("Unknown national dataset");
  const metricId = nationalMetricIds[diseaseId];
  const respiratory = rsv || Object.hasOwn(detectionFields, diseaseId);
  const id = source.id,
    runId = [id, artifact.sha256, "adapter-1"].join(":");
  const locations = [],
    series = [],
    definitions = [],
    observations = [],
    seen = new Set();
  for (const {
    code,
    name,
    period,
    value,
    components,
    locator,
    sourceDetails,
  } of rows) {
    if (!codes.has(code) || seen.has(code) || period.end > retrievedOn)
      throw new Error("Unknown, duplicate or future country report: " + code);
    seen.add(code);
    const locationId = "country:" + code,
      definitionId = id + ":" + code + ":definition:1";
    locations.push({
      id: locationId,
      name,
      level: "country",
      parentId: null,
      externalCodes: { iso3: code },
    });
    definitions.push({
      id: definitionId,
      version: 1,
      caseClassification: metrics[metricId].definition,
      surveillanceSetting: respiratory
        ? sourceDetails.ORIGIN_SOURCE
        : "National surveillance",
      populationScope: name,
      methodology: rsv
        ? "100 × RSV / RSV_PROCESSED"
        : "Source-reported " + metrics[metricId].name,
    });
    const s = {
      datasetId: id,
      diseaseId,
      metricId,
      locationId,
      definitionId,
      dimensions: respiratory ? { setting: sourceDetails.ORIGIN_SOURCE } : {},
    };
    s.id = seriesIdentity(s);
    series.push(s);
    observations.push({
      schemaVersion: 1,
      id: runId + ":" + locator,
      seriesId: s.id,
      period,
      value,
      status: value === null ? "missing" : "reported",
      components,
      provisional: true,
      provenance: {
        ingestionRunId: runId,
        sourceRecordLocator: locator,
        valueOrigin: rsv ? "derived" : "source_reported",
        calculationVersion: rsv ? "rsv-positivity-v2" : null,
      },
      qualityFlags: ["reporting_completeness_unknown"],
      sourceDetails,
    });
  }
  if (!observations.some((o) => o.status === "reported"))
    throw new Error("No reported national observations");
  return acceptBundle({
    schemaVersion: 1,
    sources: [source],
    datasets: [
      {
        id,
        sourceId: id,
        diseaseId,
        metricIds: [metricId],
        coverage: "National",
        refreshPolicy: "Pinned manual download",
        dimensions: respiratory ? ["setting"] : [],
        license: source.license,
        attribution: source.attribution,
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
        retrievedOn,
        sourcePublishedAt: null,
        artifactReference: artifact.path,
        artifactHash: artifact.sha256,
        adapterVersion: "1",
        status: "validated_local_candidate",
      },
    ],
    observations,
  });
}
