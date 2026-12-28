import { csvParse } from "d3";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import process from "node:process";

// MMWR week 1 contains January 4 and runs Sunday–Saturday.
export function mmwrPeriod(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const start = Date.UTC(year, 0, 4 - jan4.getUTCDay() + (week - 1) * 7);
  return {
    periodStart: new Date(start).toISOString().slice(0, 10),
    periodEnd: new Date(start + 6 * 86400000).toISOString().slice(0, 10),
  };
}

export function prepareCdc(text, geometry) {
  // The CDC export has an explanatory line BEFORE its actual CSV header.
  const header = text.indexOf("REGION TYPE,REGION,YEAR,WEEK,");
  if (header < 0) throw new Error("CDC weekly clinical-lab header not found");
  const rows = csvParse(text.slice(header));
  const required = [
    "REGION TYPE",
    "REGION",
    "YEAR",
    "WEEK",
    "TOTAL SPECIMENS",
    "TOTAL A",
    "TOTAL B",
    "PERCENT POSITIVE",
  ];
  for (const column of required)
    if (!rows.columns.includes(column)) throw new Error(`Missing ${column}`);
  const states = new Map(
    geometry.objects.regions.geometries
      .filter((area) => area.properties.adm0_a3 === "USA")
      .map((area) => [area.properties.name, area.id]),
  );
  const seen = new Set();
  const observations = rows
    .map((row) => {
      const year = Number(row.YEAR),
        week = Number(row.WEEK);
      if (
        row["REGION TYPE"] !== "States" ||
        !Number.isInteger(year) ||
        year < 2000 ||
        !Number.isInteger(week) ||
        week < 1 ||
        week > 53
      )
        throw new Error("Invalid CDC geography/year/week");
      const key = `${row.REGION}|${year}|${week}`;
      if (seen.has(key)) throw new Error(`Duplicate CDC observation: ${key}`);
      seen.add(key);
      const numeric = (value) => {
        if (value === "X" || value.trim() === "") return null;
        const number = Number(value);
        if (!Number.isFinite(number) || number < 0)
          throw new Error(`Invalid CDC number: ${value}`);
        return number;
      };
      const tested = numeric(row["TOTAL SPECIMENS"]);
      const influenzaA = numeric(row["TOTAL A"]),
        influenzaB = numeric(row["TOTAL B"]);
      const reportedPositivity = numeric(row["PERCENT POSITIVE"]);
      for (const count of [tested, influenzaA, influenzaB])
        if (count !== null && !Number.isSafeInteger(count))
          throw new Error("Invalid specimen count");
      const detections =
        influenzaA === null || influenzaB === null
          ? null
          : influenzaA + influenzaB;
      let status = "valid";
      if (tested === null || detections === null || reportedPositivity === null)
        status = "unavailable";
      else if (tested === 0) status = "zero_tested";
      else if (
        detections > tested ||
        reportedPositivity > 100 ||
        Math.abs((100 * detections) / tested - reportedPositivity) > 0.011
      )
        status = "invalid_counts";
      // CDC's New York jurisdiction excludes NYC: it cannot fill the entire NY shape.
      const geographyNote =
        row.REGION === "New York"
          ? "CDC reports New York excluding New York City; full-state coverage unavailable."
          : null;
      if (geographyNote) status = "partial_geography";
      return {
        areaId: states.get(row.REGION) ?? null,
        countryCode: "USA",
        areaName: row.REGION,
        sourceName: "CDC clinical laboratories",
        sourceUrl: "https://gis.cdc.gov/grasp/fluview/fluportaldashboard.html",
        weekSystem: "MMWR",
        year,
        week,
        ...mmwrPeriod(year, week),
        tested,
        detections,
        influenzaA,
        influenzaB,
        reportedPositivity,
        positivity: status === "valid" ? reportedPositivity : null,
        denominatorValue: tested,
        denominatorMethod: "tested_specimens",
        status,
        geographyNote,
      };
    })
    .sort(
      (a, b) =>
        a.periodEnd.localeCompare(b.periodEnd) ||
        a.areaName.localeCompare(b.areaName),
    );
  const periods = [
    ...new Map(
      observations.map((row) => [
        row.periodEnd,
        { periodStart: row.periodStart, periodEnd: row.periodEnd },
      ]),
    ).values(),
  ];
  return {
    schemaVersion: 1,
    source: {
      name: "CDC FluView clinical laboratories",
      url: "https://gis.cdc.gov/grasp/fluview/fluportaldashboard.html",
    },
    periods,
    observations,
  };
}

async function main() {
  const text = await readFile(
    new URL(
      "../../data/raw/cdc/fluview/ICL_NREVSS_Clinical_Labs.csv",
      import.meta.url,
    ),
    "utf8",
  );
  const geometry = JSON.parse(
    await readFile(
      new URL(
        "../../src/data/geography/north-america-regions.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const data = prepareCdc(text, geometry);
  await writeFile(
    new URL("../../src/data/surveillance/cdc-influenza.json", import.meta.url),
    JSON.stringify(data) + "\n",
  );
  console.log(
    `Prepared ${data.observations.length} CDC records over ${data.periods.length} weeks.`,
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
