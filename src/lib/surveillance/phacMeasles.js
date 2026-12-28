import { metrics } from "./catalog.js";
import { acceptBundle, seriesIdentity } from "./contracts.js";

const metricId = "measles_phac_confirmed_probable_cases";
export const phacJurisdictions = {
  48: ["Alberta", "CA-AB"],
  59: ["British Columbia", "CA-BC"],
  46: ["Manitoba", "CA-MB"],
  13: ["New Brunswick", "CA-NB"],
  10: ["Newfoundland and Labrador", "CA-NL"],
  61: ["Northwest Territories", "CA-NT"],
  12: ["Nova Scotia", "CA-NS"],
  62: ["Nunavut", "CA-NU"],
  35: ["Ontario", "CA-ON"],
  11: ["Prince Edward Island", "CA-PE"],
  24: ["Quebec", "CA-QC"],
  47: ["Saskatchewan", "CA-SK"],
  60: ["Yukon", "CA-YT"],
};
const geoColumns = [
  "pruid",
  "pt_name",
  "num_new_cases",
  "num_cases",
  "last_onset_epi_week",
];
const weekColumn = "Epidemiological week of rash onset";
const nationalColumn = "01: Canada";
const globalColumns = [
  "Full description",
  "Variable name",
  "Value",
  "Value_fr",
  "Comments",
];
const count = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(Number(value))
  )
    throw new Error("Invalid or missing PHAC measles count");
  return Number(value);
};
function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}
function validateColumns(rows, columns) {
  requireCondition(
    Array.isArray(rows) &&
      rows.length > 0 &&
      (!rows.columns ||
        (rows.columns.length === columns.length &&
          columns.every((c) => rows.columns.includes(c)))) &&
      rows.every(
        (r) =>
          Object.keys(r).length === columns.length &&
          columns.every((c) => Object.hasOwn(r, c)),
      ),
    "Unexpected PHAC CSV schema",
  );
}
const sum = (values) => values.reduce((a, b) => a + b, 0);

export function adaptPhacMeasles(raw, metadata, geometry) {
  requireCondition(
    metadata.datasetId === "phac-regional-measles" &&
      metadata.year === 2026 &&
      metadata.reportWeek === 49 &&
      metadata.sourceDataAsOf === "2026-12-12" &&
      metadata.sourceUpdate === "2026-12-21 15:00:00" &&
      metadata.reuseReview?.status === "local_preparation_only" &&
      metadata.reuseReview.publicRedistributionCleared === false &&
      metadata.artifacts?.length === 8 &&
      metadata.artifacts.every((a) => /^[a-f0-9]{64}$/.test(a.sha256)) &&
      raw.updateDate.trim() === metadata.sourceUpdate,
    "Unexpected PHAC acquisition or provenance",
  );
  return adaptPhacRelease(raw, metadata, geometry, {
    weekStart: "2026-12-06",
    yearStart: "2026-01-04",
    staged: false,
  });
}

export function adaptStagedPhacMeasles(raw, metadata, geometry) {
  // Only the reviewed 2026 epidemiological year is accepted for this pilot.
  // A new year requires explicit calendar, schema and source-scope review.
  const yearStart = "2026-01-04";
  requireCondition(
    metadata.datasetId === "phac-regional-measles" &&
      metadata.year === 2026 &&
      Number.isInteger(metadata.reportWeek) &&
      metadata.reportWeek >= 1 &&
      metadata.reportWeek <= 52 &&
      metadata.reuseReview?.status === "local_preparation_only" &&
      metadata.reuseReview.publicRedistributionCleared === false &&
      /^[a-f0-9]{64}$/.test(metadata.contentDigest ?? "") &&
      metadata.artifacts?.length === 4 &&
      metadata.artifacts.every((a) => /^[a-f0-9]{64}$/.test(a.sha256)) &&
      raw.updateDate.trim() === metadata.sourceUpdate,
    "Unexpected staged PHAC acquisition, reporting year or provenance",
  );
  const start = Date.parse(yearStart);
  const date = (days) =>
    new Date(start + days * 86400000).toISOString().slice(0, 10);
  const weekStart = date((metadata.reportWeek - 1) * 7);
  requireCondition(
    metadata.weekStart === weekStart &&
      metadata.sourceDataAsOf === date(metadata.reportWeek * 7 - 1),
    "Invalid PHAC epidemiological week bounds",
  );
  return adaptPhacRelease(raw, metadata, geometry, {
    weekStart,
    yearStart,
    staged: true,
  });
}

function adaptPhacRelease(
  raw,
  metadata,
  geometry,
  { weekStart, yearStart, staged },
) {
  const entries = Object.entries(phacJurisdictions);
  const shapes = geometry.objects.regions.geometries.filter(
    (g) => g.properties.adm0_a3 === "CAN",
  );
  requireCondition(
    shapes.length === entries.length &&
      entries.every(
        ([, [name, id]]) =>
          shapes.filter(
            (g) =>
              g.id === id &&
              g.properties.name === (name === "Quebec" ? "Québec" : name),
          ).length === 1,
      ),
    "Unexpected PHAC geography crosswalk",
  );

  validateColumns(raw.geographic, geoColumns);
  validateColumns(raw.globals, globalColumns);
  const globals = new Map();
  for (const row of raw.globals) {
    const key = row["Variable name"];
    requireCondition(
      key && !globals.has(key),
      "Duplicate or missing PHAC global variable",
    );
    globals.set(key, row.Value);
  }
  const globalCount = (key) => count(globals.get(key));
  requireCondition(
    globals.get("report_year") === String(metadata.year) &&
      globals.get("report_week") === String(metadata.reportWeek) &&
      globals.get("week_start") === weekStart &&
      globals.get("week_end") === metadata.sourceDataAsOf,
    "Unexpected PHAC reporting period",
  );

  const geographic = new Map();
  for (const [index, row] of raw.geographic.entries()) {
    const name =
      row.pruid === "82"
        ? "International visitors"
        : phacJurisdictions[row.pruid]?.[0];
    requireCondition(
      name && name === row.pt_name && !geographic.has(row.pruid),
      "Unexpected or duplicate PHAC geography",
    );
    const value = count(row.num_cases),
      newlyReported = count(row.num_new_cases);
    const lastWeek =
      row.last_onset_epi_week === "" ? null : count(row.last_onset_epi_week);
    requireCondition(
      newlyReported <= value &&
        (value === 0
          ? lastWeek === null
          : lastWeek >= 1 && lastWeek <= metadata.reportWeek),
      "Invalid PHAC geographic counts or onset week",
    );
    geographic.set(row.pruid, { row, index, value, newlyReported, lastWeek });
  }
  requireCondition(
    geographic.size === 14 &&
      geographic.has("82") &&
      entries.every(([code]) => geographic.has(code)),
    "Incomplete PHAC geography",
  );
  const regional = entries.map(([code]) => geographic.get(code));
  const visitors = geographic.get("82");
  const regionalTotal = sum(regional.map((r) => r.value));
  const overallTotal = regionalTotal + visitors.value;
  const positiveReports = regional.filter((r) => r.value > 0).length;
  requireCondition(
    overallTotal === globalCount("measles_annual_total") &&
      overallTotal ===
        globalCount("measles_annual_confirm") +
          globalCount("measles_annual_probable") &&
      visitors.value === globalCount("measles_annual_int") &&
      positiveReports === globalCount("measles_annual_pt_count") &&
      sum(regional.map((r) => r.newlyReported)) ===
        globalCount("measles_new_can") &&
      visitors.newlyReported === globalCount("measles_new_int") &&
      sum([...geographic.values()].map((r) => r.newlyReported)) ===
        globalCount("measles_new_total") &&
      globalCount("measles_new_total") ===
        globalCount("measles_new_confirm") +
          globalCount("measles_new_probable") &&
      Math.max(...[...geographic.values()].map((r) => r.lastWeek ?? 0)) ===
        globalCount("measles_latest_week_onset"),
    "PHAC dashboard totals disagree",
  );

  const columns = entries.map(([code, [name]]) => `${code}: ${name}`);
  validateColumns(raw.weekly, [weekColumn, ...columns, nationalColumn]);
  const weeks = new Map();
  for (const row of raw.weekly) {
    const label = row[weekColumn];
    requireCondition(
      (label === "TOTAL" || /^(?:[1-9]|[1-4][0-9]|5[0-3])$/.test(label)) &&
        !weeks.has(label),
      "Unexpected or duplicate PHAC weekly row",
    );
    weeks.set(label, row);
  }
  requireCondition(weeks.size === 54, "Incomplete PHAC weekly evidence");
  const totals = columns.map(() => 0);
  const lastWeeks = columns.map(() => null);
  for (let week = 1; week <= 53; week++) {
    const row = weeks.get(String(week));
    if (week > metadata.reportWeek) {
      requireCondition(
        columns.every((c) => row[c] === "") && row[nationalColumn] === "0",
        "Unexpected PHAC future week values",
      );
      continue;
    }
    const values = columns.map((c) => count(row[c]));
    requireCondition(
      sum(values) === count(row[nationalColumn]),
      "PHAC weekly national subtotal disagrees",
    );
    values.forEach((value, i) => {
      totals[i] += value;
      if (value > 0) lastWeeks[i] = week;
    });
  }
  const totalRow = weeks.get("TOTAL");
  requireCondition(
    regional.every(
      (r, i) =>
        r.value === totals[i] &&
        r.value === count(totalRow[columns[i]]) &&
        r.lastWeek === lastWeeks[i],
    ) && regionalTotal === count(totalRow[nationalColumn]),
    "PHAC weekly and geographic totals disagree",
  );

  const id = metadata.datasetId;
  const artifact = metadata.artifacts[0];
  const runId = staged
    ? `${id}:${metadata.contentDigest}:staged-adapter-1`
    : `${id}:${metadata.artifacts
        .slice(0, 4)
        .map((a) => a.sha256)
        .join(":")}:adapter-1`;
  const parentId = "country:CAN";
  const period = {
    start: yearStart,
    end: metadata.sourceDataAsOf,
    granularity: "irregular",
    aggregation: "year_to_date",
    dateBasis: "onset",
    calendar: "PHAC epidemiological year",
    year: metadata.year,
  };
  const locations = [
    {
      id: parentId,
      name: "Canada",
      level: "country",
      parentId: null,
      externalCodes: { iso3: "CAN" },
    },
  ];
  const definitions = [],
    series = [],
    observations = [];
  for (const [code, [name, locationId]] of entries) {
    const { row, index, value } = geographic.get(code);
    const definitionId = `${id}:${locationId}:definition:1`;
    locations.push({
      id: locationId,
      name,
      level: "subnational",
      parentId,
      externalCodes: { iso3: "CAN", subdivision: locationId, pruid: code },
    });
    definitions.push({
      id: definitionId,
      version: 1,
      caseClassification: metrics[metricId].definition,
      surveillanceSetting:
        "Provincial and territorial surveillance reports to PHAC",
      populationScope:
        code === "24"
          ? "Quebec reports, including some temporarily residing individuals"
          : `Reports attributed to ${name}; separately reported international visitors excluded`,
      methodology:
        "Preserve the source geographic total; no geographic aggregation or class estimation.",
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
        sourceRecordLocator: `geographic_distribution.csv:row:${index + 2}`,
        valueOrigin: "source_reported",
        calculationVersion: null,
        periodEvidence: metadata.periodEvidence,
      },
      qualityFlags: [
        "reporting_completeness_unknown",
        "probable_reporting_nonuniform",
        ...(code === "24" ? ["temporary_residence_scope"] : []),
        ...(value === 0 ? ["literal_source_zero"] : []),
      ],
      sourceDetails: { ...row },
    });
  }
  const bundle = acceptBundle({
    schemaVersion: 1,
    sources: [metadata.source],
    datasets: [
      {
        id,
        sourceId: metadata.source.id,
        diseaseId: "measles",
        metricIds: [metricId],
        coverage:
          "13 Canadian provinces and territories; no national or visitor observation",
        refreshPolicy: staged
          ? "Staged PHAC export (private candidate)"
          : "Pinned manual PHAC export",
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
        retrievedAt: staged ? metadata.retrievedAt : null,
        retrievedOn: metadata.retrievedOn,
        sourcePublishedAt: null,
        sourceDataAsOf: metadata.sourceDataAsOf,
        artifactReference: artifact.path,
        artifactHash: artifact.sha256,
        ...(staged ? { artifactSetDigest: metadata.contentDigest } : {}),
        adapterVersion: staged ? "staged-1" : "1",
        status: "validated_local_candidate",
      },
    ],
    observations,
  });
  const explicitZeros = regional.length - positiveReports;
  return {
    bundle,
    diagnostics: {
      jurisdictions: regional.length,
      positiveReports,
      explicitZeros,
      regionalTotal,
      internationalVisitors: visitors.value,
      overallTotal,
      mappedReports: observations.length,
      mappedZeros: explicitZeros,
      unmappedReports: 0,
      weeklyRows: metadata.reportWeek,
    },
  };
}
