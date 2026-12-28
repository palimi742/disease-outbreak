import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

export const provinceIds = {
  "Newfoundland and Labrador": "CA-NL",
  "Prince Edward Island": "CA-PE",
  "Nova Scotia": "CA-NS",
  "New Brunswick": "CA-NB",
  Quebec: "CA-QC",
  Ontario: "CA-ON",
  Manitoba: "CA-MB",
  Saskatchewan: "CA-SK",
  Alberta: "CA-AB",
  "British Columbia": "CA-BC",
  Yukon: "CA-YT",
  "Northwest Territories": "CA-NT",
  Nunavut: "CA-NU",
};

export function preparePhac(snapshot) {
  if (!snapshot.rows?.length) throw new Error("Empty PHAC table snapshot");
  const seen = new Set();
  const observations = [];
  const totals = new Map();
  for (const row of snapshot.rows) {
    const timestamp = Date.parse(`${row.periodEnd}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(row.periodEnd) ||
      !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== row.periodEnd ||
      new Date(timestamp).getUTCDay() !== 6
    )
      throw new Error("Invalid PHAC week-ending date");
    if (
      !Number.isInteger(row.year) ||
      !Number.isInteger(row.week) ||
      row.week < 1 ||
      row.week > 53
    )
      throw new Error("Invalid PHAC surveillance week");
    const key = `${row.jurisdiction}|${row.periodEnd}`;
    if (seen.has(key)) throw new Error(`Duplicate PHAC record: ${key}`);
    seen.add(key);
    for (const value of [row.tests, row.detections])
      if (value !== null && (!Number.isSafeInteger(value) || value < 0))
        throw new Error("Invalid PHAC count");
    if (row.jurisdiction === "Canada") {
      totals.set(row.periodEnd, row);
      continue;
    }
    const areaId = provinceIds[row.jurisdiction];
    if (!areaId) throw new Error(`Unknown province: ${row.jurisdiction}`);
    const status =
      row.tests === null || row.detections === null
        ? "unavailable"
        : row.tests === 0
          ? "zero_tested"
          : row.detections > row.tests
            ? "invalid_counts"
            : "valid";
    observations.push({
      areaId,
      countryCode: "CAN",
      areaName: row.jurisdiction,
      sourceName: "PHAC FluWatch+",
      sourceUrl: snapshot.sourceUrl,
      geographyLevel: "Province/territory",
      weekSystem: "PHAC surveillance",
      year: row.year,
      week: row.week,
      periodStart: new Date(timestamp - 6 * 86400000)
        .toISOString()
        .slice(0, 10),
      periodEnd: row.periodEnd,
      tested: row.tests,
      detections: row.detections,
      denominatorValue: row.tests,
      denominatorMethod: "tested_specimens",
      positivity:
        status === "valid"
          ? Math.round((row.detections / row.tests) * 10000) / 100
          : null,
      status,
    });
  }
  observations.sort(
    (a, b) =>
      a.periodEnd.localeCompare(b.periodEnd) ||
      a.areaId.localeCompare(b.areaId),
  );
  const periods = [
    ...new Map(
      observations.map((r) => [
        r.periodEnd,
        { periodStart: r.periodStart, periodEnd: r.periodEnd },
      ]),
    ).values(),
  ];
  // Confirm visible provincial aggregates reconcile with the national table row.
  for (const period of periods) {
    const rows = observations.filter((r) => r.periodEnd === period.periodEnd);
    if (rows.length !== 13)
      throw new Error(`Expected 13 provinces/territories: ${period.periodEnd}`);
    const total = totals.get(period.periodEnd);
    if (
      total &&
      rows.every((r) => r.tested !== null && r.detections !== null) &&
      (rows.reduce((n, r) => n + r.tested, 0) !== total.tests ||
        rows.reduce((n, r) => n + r.detections, 0) !== total.detections)
    )
      throw new Error(
        `Provincial totals do not reconcile: ${period.periodEnd}`,
      );
  }
  return {
    schemaVersion: 1,
    source: {
      name: "PHAC FluWatch+",
      url: snapshot.sourceUrl,
      retrievedOn: snapshot.retrievedOn,
      pageUpdatedOn: snapshot.pageUpdatedOn,
    },
    periods,
    observations,
  };
}
async function main() {
  const snapshot = JSON.parse(
    await readFile(
      new URL(
        "../../data/raw/phac/fluwatch/provincial-table-2026-12-15.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const data = preparePhac(snapshot);
  await writeFile(
    new URL("../../src/data/surveillance/phac-influenza.json", import.meta.url),
    JSON.stringify(data) + "\n",
  );
  console.log(
    `Prepared ${data.observations.length} province-week records over ${data.periods.length} weeks.`,
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
