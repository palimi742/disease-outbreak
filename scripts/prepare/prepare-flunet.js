import { csvParse } from "d3";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import process from "node:process";

const inputUrl = new URL(
  "../../data/raw/who/flunet/VIW_FNT.csv",
  import.meta.url,
);
const outputUrl = new URL(
  "../../src/data/surveillance/influenza.json",
  import.meta.url,
);
const requiredColumns = [
  "COUNTRY_CODE",
  "COUNTRY_AREA_TERRITORY",
  "ISO_WEEKSTARTDATE",
  "ISO_YEAR",
  "ISO_WEEK",
  "INF_ALL",
  "INF_NEGATIVE",
  "SPEC_PROCESSED_NB",
  "INF_A",
  "INF_B",
  "ORIGIN_SOURCE",
  "PSOURCE_PPOS_INF",
];

// 1. Parse CSV correctly, including quoted commas and multiline comments.
export function parseFlunet(text) {
  const nulBytesRemoved = (text.match(/\0/g) ?? []).length;
  const rows = csvParse(text.replace(/^\uFEFF/, "").replace(/\0/g, ""));
  const missing = requiredColumns.filter(
    (column) => !rows.columns.includes(column),
  );
  if (missing.length)
    throw new Error(`Missing CSV columns: ${missing.join(", ")}`);
  if (!rows.length) throw new Error("The CSV contains no observations.");
  return { rows, nulBytesRemoved };
}

// Blank counts are unknown, not zero. Reject malformed or negative counts.
function count(value) {
  if (value.trim() === "") return null;
  if (!/^\d+$/.test(value)) throw new Error(`Invalid count: ${value}`);
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error(`Unsafe count: ${value}`);
  return number;
}

// 2. Remove exact duplicates, then group by country, ISO week, and source.
export function prepareFlunet(rows, { weeks = 104 } = {}) {
  if (!Number.isInteger(weeks) || weeks < 1)
    throw new Error("weeks must be a positive integer");
  // Compare every column, including comments, before calling rows duplicates.
  const columns = Object.keys(rows[0] ?? {}).sort();
  const seen = new Set();
  let exactDuplicatesRemoved = 0;
  const groups = new Map();
  const allWeeks = new Set();
  for (const row of rows) {
    const signature = JSON.stringify(columns.map((column) => row[column]));
    if (seen.has(signature)) {
      exactDuplicatesRemoved++;
      continue;
    }
    seen.add(signature);
    if (!["SENTINEL", "NONSENTINEL", "NOTDEFINED"].includes(row.ORIGIN_SOURCE))
      throw new Error(`Unknown surveillance source: ${row.ORIGIN_SOURCE}`);
    const date = row.ISO_WEEKSTARTDATE;
    const timestamp = Date.parse(`${date}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== date ||
      new Date(timestamp).getUTCDay() !== 1
    ) {
      throw new Error(`Invalid ISO week start: ${date}`);
    }
    // ISO years are defined by the Thursday in the reporting week.
    const thursday = new Date(timestamp + 3 * 86400000);
    const isoYear = thursday.getUTCFullYear();
    const isoWeek = Math.ceil(
      ((thursday - Date.UTC(isoYear, 0, 1)) / 86400000 + 1) / 7,
    );
    if (Number(row.ISO_YEAR) !== isoYear || Number(row.ISO_WEEK) !== isoWeek) {
      throw new Error(`Inconsistent ISO year/week: ${date}`);
    }
    if (!row.COUNTRY_CODE.trim()) throw new Error("Missing country code");
    allWeeks.add(date);
    const key = `${row.COUNTRY_CODE}|${date}|${row.ORIGIN_SOURCE}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const latestWeek = [...allWeeks].sort().at(-1);
  const cutoff = new Date(
    Date.parse(`${latestWeek}T00:00:00Z`) - (weeks - 1) * 7 * 86400000,
  )
    .toISOString()
    .slice(0, 10);
  const observations = [];
  const issues = {};

  // 3. Preserve each source, including non-preferred sources. The WHO flag
  // is metadata, not a requirement for retaining a source-specific observation.
  for (const group of groups.values()) {
    const first = group[0];
    if (first.ISO_WEEKSTARTDATE < cutoff) continue;
    // Different rows for the SAME source/week remain a genuine conflict.
    const row = group.length === 1 ? first : null;
    let status = row ? "valid" : "conflicting_source_records";
    let detections = null,
      processed = null,
      negative = null,
      influenzaA = null,
      influenzaB = null;
    let positivity = null;
    let denominatorMethod = null;
    let denominatorValue = null;
    let denominatorMismatch = null;
    if (row) {
      try {
        detections = count(row.INF_ALL);
        processed = count(row.SPEC_PROCESSED_NB);
        negative = count(row.INF_NEGATIVE);
        influenzaA = count(row.INF_A);
        influenzaB = count(row.INF_B);
        // Prefer sampling-week results. Only missing negatives allow fallback;
        // explicit zero results or malformed counts must not be bypassed.
        if (detections !== null && negative !== null && processed !== null)
          denominatorMismatch = detections + negative !== processed;
        if (detections === null) status = "missing_counts";
        else if (negative !== null) {
          const total = detections + negative;
          if (!Number.isSafeInteger(total)) status = "invalid_counts";
          else if (total === 0) status = "zero_results";
          else {
            denominatorMethod = "positive_plus_negative";
            denominatorValue = total;
          }
        } else if (processed === null) status = "missing_counts";
        else if (processed === 0) status = "zero_processed";
        else if (detections > processed) status = "detections_exceed_processed";
        else {
          denominatorMethod = "processed_specimens";
          denominatorValue = processed;
        }
        if (denominatorValue !== null)
          positivity =
            Math.round((detections / denominatorValue) * 10000) / 100;
      } catch {
        status = "invalid_counts";
        detections = processed = negative = influenzaA = influenzaB = null;
        denominatorMismatch = null;
      }
    }
    if (status !== "valid") issues[status] = (issues[status] ?? 0) + 1;
    observations.push({
      countryCode: first.COUNTRY_CODE,
      countryName: first.COUNTRY_AREA_TERRITORY,
      weekStart: first.ISO_WEEKSTARTDATE,
      isoYear: Number(first.ISO_YEAR),
      isoWeek: Number(first.ISO_WEEK),
      surveillanceSource: first.ORIGIN_SOURCE,
      preferredForPositivity: row ? row.PSOURCE_PPOS_INF === "1" : null,
      detections,
      processed,
      negative,
      denominatorMethod,
      denominatorValue,
      denominatorMismatch,
      influenzaA,
      influenzaB,
      positivity,
      status,
    });
  }
  observations.sort(
    (a, b) =>
      a.weekStart.localeCompare(b.weekStart) ||
      a.countryCode.localeCompare(b.countryCode) ||
      a.surveillanceSource.localeCompare(b.surveillanceSource),
  );

  // 4. Count unique countries so two sources do not double country coverage.
  // Also expose separate coverage for each source; overall coverage means ANY
  // valid source, not a recommendation to mix sources on a map.
  const coverage = new Map();
  for (const observation of observations) {
    if (!coverage.has(observation.weekStart))
      coverage.set(observation.weekStart, {
        reporting: new Set(),
        valid: new Set(),
        bySource: new Map(),
      });
    const week = coverage.get(observation.weekStart);
    week.reporting.add(observation.countryCode);
    if (observation.status === "valid") week.valid.add(observation.countryCode);
    if (!week.bySource.has(observation.surveillanceSource))
      week.bySource.set(observation.surveillanceSource, {
        reportingCountries: 0,
        validCountries: 0,
      });
    const source = week.bySource.get(observation.surveillanceSource);
    source.reportingCountries++;
    if (observation.status === "valid") source.validCountries++;
  }
  const coverageByWeek = [...coverage].map(([weekStart, week]) => ({
    weekStart,
    reportingCountries: week.reporting.size,
    validCountries: week.valid.size,
    bySource: Object.fromEntries(week.bySource),
  }));
  const recent = coverageByWeek.slice(-12);
  const peak = Math.max(...recent.map((week) => week.validCountries));
  // Heuristic, not a WHO completeness assessment: latest week with >=90% of
  // the best coverage from any source in the last 12 observed weeks.
  const suggestedWeek =
    peak > 0
      ? recent.findLast((week) => week.validCountries >= peak * 0.9).weekStart
      : null;
  return {
    schemaVersion: 3,
    disease: "influenza",
    source: {
      name: "WHO FluNet",
      file: "VIW_FNT.csv",
      url: "https://www.who.int/teams/global-influenza-programme/surveillance-and-monitoring/influenza-surveillance-outputs",
    },
    metric: {
      name: "Influenza test positivity",
      unit: "%",
      formula: "100 * INF_ALL / denominatorValue",
      denominatorPolicy:
        "Prefer INF_ALL + INF_NEGATIVE; use SPEC_PROCESSED_NB only when INF_NEGATIVE is missing. Zero or invalid results are not replaced by fallback.",
      caveat:
        "Surveillance specimens, not population infection prevalence. Processing and sampling weeks may differ; surveillance methods vary by country.",
    },
    selectionPolicy:
      "Exact duplicate rows are removed across all columns. Each country/week/source is retained separately, regardless of preferred flag. Conflicting rows within a source are flagged; sources are never summed or substituted.",
    window: { weeks, cutoff, latestWeek, suggestedWeek },
    preprocessing: { inputRows: rows.length, exactDuplicatesRemoved },
    coverageByWeek,
    issues,
    denominatorSummary: {
      positivePlusNegative: observations.filter(
        (r) => r.denominatorMethod === "positive_plus_negative",
      ).length,
      processedFallback: observations.filter(
        (r) => r.denominatorMethod === "processed_specimens",
      ).length,
      mismatches: observations.filter((r) => r.denominatorMismatch === true)
        .length,
    },
    observations,
  };
}

// 5. Read and write paths relative to this script, independent of the shell cwd.
async function main() {
  const { rows, nulBytesRemoved } = parseFlunet(
    await readFile(inputUrl, "utf8"),
  );
  const data = prepareFlunet(rows);
  data.preprocessing.nulBytesRemoved = nulBytesRemoved;
  await writeFile(outputUrl, JSON.stringify(data) + "\n");
  console.log(
    JSON.stringify(
      {
        output: fileURLToPath(outputUrl),
        observations: data.observations.length,
        ...data.window,
        issues: data.issues,
        denominatorSummary: data.denominatorSummary,
        preprocessing: data.preprocessing,
        recentCoverage: data.coverageByWeek.slice(-8),
      },
      null,
      2,
    ),
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(`FluNet preparation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
