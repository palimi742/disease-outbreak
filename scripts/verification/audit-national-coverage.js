// Inventory direct reports only. Do not synthesize observations from a parent,
// infer a cause for a missing report, or sum incompatible surveillance series.
import { readFileSync, writeFileSync } from "node:fs";
import { buildSnapshots } from "../snapshots/build-snapshots.js";
import { composeNationalRelease } from "../snapshots/build-national-release.js";
import { continentByCode } from "../../src/lib/continents.js";
import { countryCodeFor } from "../../src/lib/influenza.js";
import { worldSearchAreas } from "../../src/lib/worldRegions.js";
import { hhsRegions } from "../../src/lib/hhsRegions.js";
import { nationalMetricIds } from "../../src/lib/surveillance/nationalCatalog.js";
import { metrics } from "../../src/lib/surveillance/catalog.js";

const dir = new URL("../../data/raw/national/downloads/", import.meta.url);
const { files } = composeNationalRelease(
  buildSnapshots(),
  JSON.parse(readFileSync(new URL("selected-release.json", dir))),
);
const parent = new Map(
  [...worldSearchAreas, ...hhsRegions]
    .filter((a) => a.properties.countryName)
    .map((a) => [a.id, countryCodeFor(a)]),
);
const coverage = {};
for (const { id, resources } of files["disease-catalog.json"].diseases) {
  const map = files[resources.map],
    details = files[resources.details];
  const countries = new Map(
    [...continentByCode].map(([code, continent]) => [
      code,
      { continent, national: [], regions: [] },
    ]),
  );
  const unmapped = [];
  const entries = [...map.observations, ...(map.regionalObservations ?? [])];
  if (id === "influenza") {
    const period = files["mexico-catalog.json"].defaultPeriodEnd;
    for (const row of files["mexico/" + period + ".json"])
      entries.push([row.areaId, row]);
  }
  for (const [code, row] of entries) {
    const iso = parent.get(code) ?? row.countryCode ?? code;
    const country = countries.get(iso);
    if (!country) {
      unmapped.push(code);
      continue;
    }
    const detail = (details.observations ?? details)[row.detailId];
    const metric =
      row.metricId ??
      detail?.metricId ??
      nationalMetricIds[id] ??
      (row.patientSetting
        ? "influenza_confirmed_share_classified_usmer"
        : "influenza_test_positivity");
    const start = row.period?.start ?? row.periodStart ?? row.weekStart;
    const end =
      row.period?.end ??
      row.periodEnd ??
      (row.weekStart
        ? new Date(Date.parse(row.weekStart) + 6 * 86400000)
            .toISOString()
            .slice(0, 10)
        : undefined);
    const reported = ["reported", "valid"].includes(row.status);
    const value = row.value ?? row.shared?.value;
    if (
      reported &&
      (!Number.isFinite(value) || !start || !end || !metrics[metric])
    )
      throw Error("Unresolved report " + id + " " + code + " " + metric);
    const max =
      id === "dengue"
        ? 100000
        : id === "bocavirus" && code.startsWith("MX-")
          ? 70
          : metrics[metric]?.scale[1];
    const source =
      detail?.source?.publisher ??
      row.sourceName ??
      row.sourceId ??
      detail?.sourceId ??
      (row.patientSetting
        ? "DGE"
        : id === "influenza"
          ? "WHO FluNet"
          : row.metricId);
    country[code === iso ? "national" : "regions"].push({
      code,
      start,
      end,
      source,
      metric,
      setting: row.patientSetting,
      status: row.status,
      reported,
      zero: reported && value === 0,
      aboveLegend: reported && value > max,
      limitation: row.definition ?? metrics[metric]?.definition,
    });
  }
  const summary = {};
  for (const country of countries.values()) {
    const total = (summary[country.continent] ??= { national: 0, regional: 0 });
    if (country.national.some((r) => r.reported)) total.national++;
    else
      country.nationalGap =
        country.national[0]?.status ?? "No selected national observation";
    const reported = country.regions.filter((r) => r.reported);
    if (!reported.length)
      country.regionalGap = country.regions.length
        ? "No reported numeric regional result"
        : "No selected subdivision report";
    total.regional += new Set(reported.map((r) => r.code)).size;
  }
  coverage[id] = {
    unmapped,
    summary,
    countries: Object.fromEntries(countries),
  };
  console.log(
    id,
    Object.values(summary).reduce((s, v) => s + v.national, 0),
    "national",
    Object.values(summary).reduce((s, v) => s + v.regional, 0),
    "regional",
  );
}
writeFileSync(
  new URL("coverage-audit.json", dir),
  JSON.stringify(coverage, null, 2) + "\n",
);
