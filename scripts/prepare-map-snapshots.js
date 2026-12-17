import fs from "node:fs";
import { Buffer } from "node:buffer";
import { format } from "prettier";
import { withSharedInfluenza } from "../src/lib/surveillance/influenzaAdapters.js";
import {
  hasPositivity,
  nationalObservationsWithFallback,
} from "../src/lib/influenza.js";
import { latestReliablePeriod } from "../src/lib/latestData.js";
import { publishDengue } from "../src/lib/surveillance/dengueAdapter.js";
import { acceptBundle } from "../src/lib/surveillance/contracts.js";
import {
  worldwideDengueRows,
  regionalDengueRows,
} from "../src/lib/surveillance/dengueSelection.js";
const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url)));
const pick = (row, keys) =>
  Object.fromEntries(
    keys.filter((key) => row[key] !== undefined).map((key) => [key, row[key]]),
  );
const influenza = withSharedInfluenza(
  read("src/data/surveillance/influenza.json"),
  "who",
);
const cdc = withSharedInfluenza(
  read("src/data/surveillance/cdc-influenza.json"),
  "cdc",
);
const phac = withSharedInfluenza(
  read("src/data/surveillance/phac-influenza.json"),
  "phac",
);
const week = latestReliablePeriod(
  influenza.observations,
  "weekStart",
  hasPositivity,
);
const cdcWeek = latestReliablePeriod(
  cdc.observations,
  "periodEnd",
  hasPositivity,
);
const phacWeek = latestReliablePeriod(
  phac.observations,
  "periodEnd",
  hasPositivity,
);
const national = nationalObservationsWithFallback(influenza, week, "SENTINEL");
const regional = new Map(
  [
    ...cdc.observations.filter(
      (row) => row.periodEnd === cdcWeek && row.areaId,
    ),
    ...phac.observations.filter(
      (row) => row.periodEnd === phacWeek && row.areaId,
    ),
  ].map((row) => [row.areaId, row]),
);
const influenzaDetails = {};
const compactFlu = (row, id) => {
  influenzaDetails[id] = {
    ...row,
    shared: pick(row.shared, ["value", "provenance"]),
  };
  return {
    ...pick(row, [
      "countryCode",
      "countryName",
      "areaId",
      "status",
      "positivity",
      "weekStart",
      "periodStart",
      "periodEnd",
      "sourceName",
      "surveillanceSource",
      "fallbackReason",
      "requestedWeek",
      "requestedSource",
    ]),
    shared: { value: row.shared.value },
    detailId: id,
  };
};
const fluMap = {
  schemaVersion: 1,
  week,
  cdcWeek,
  phacWeek,
  sourceUrl: influenza.source.url,
  regionalCountries: ["USA", "CAN"],
  observations: [...national].map(([code, row]) => [
    code,
    compactFlu(row, `national:${code}`),
  ]),
  regionalObservations: [...regional].map(([id, row]) => [
    id,
    compactFlu(row, `regional:${id}`),
  ]),
};
const who = read("src/data/surveillance/who-dengue.json");
const paho = read("data/raw/paho/dengue/country-table-ew44-2026.json");
const review = read("data/raw/canada/dengue/review.json");
const nationalBundles = read(
  "src/data/surveillance/north-america-dengue.json",
).map(acceptBundle);
const nationalDengue = worldwideDengueRows(
  [acceptBundle(who), publishDengue(paho), ...nationalBundles],
  review.reportingYear,
);
const regionalDengue = regionalDengueRows(
  nationalBundles,
  review.reportingYear,
);
const profiles = {
  ...Object.fromEntries(
    nationalBundles
      .filter((bundle) =>
        bundle.observations.some(
          (row) => row.period.year === review.reportingYear,
        ),
      )
      .map((bundle) => [bundle.metadata.source.id, bundle.metadata]),
  ),
  [who.metadata.source.id]: who.metadata,
  [paho.source.id]: { ...paho, sourceDataAsOf: null },
};
// Profiles retain attribution and methodology; observation arrays belong to detail records.
for (const profile of Object.values(profiles)) delete profile.observations;
const dengueRows = new Map([...nationalDengue, ...regionalDengue]);
const dengueDetails = {
  sourceProfiles: profiles,
  observations: Object.fromEntries(dengueRows),
};
const compactDengue = (row, id) => ({
  ...pick(row, [
    "countryCode",
    "observedLocationLevel",
    "observedLocationId",
    "metricId",
    "period",
    "value",
    "status",
    "provisional",
    "fallbackReason",
  ]),
  sourceId: row.source.id,
  detailId: id,
  sourceDetails: pick(row.sourceDetails, [
    "COUNTRY",
    "countryName",
    "locationName",
    "reportLabel",
    "coverageNote",
  ]),
});
const reported = [...nationalDengue.values()].filter(
  (row) => row.status === "reported",
);
const dengueMap = {
  schemaVersion: 1,
  observations: [...dengueRows].map(([id, row]) => [
    id,
    compactDengue(row, id),
  ]),
  sourceProfiles: Object.fromEntries(
    Object.entries(profiles).map(([id, profile]) => [
      id,
      {
        ...pick(profile, ["retrievedOn", "lastCheckedOn", "sourceDataAsOf"]),
        source: pick(profile.source, ["id", "publisher", "landingUrl"]),
      },
    ]),
  ),
  coverage: {
    reportingYear: review.reportingYear,
    provinceReviewDate: review.checkedOn,
    sourceLocations: who.locations.length,
    mappedRecords: nationalDengue.size,
    reportedProvinces: 0,
    reportedStates: [...regionalDengue.values()].filter(
      (row) => row.status === "reported" && row.countryCode === "USA",
    ).length,
    reportedLocations: reported.length,
    annual: reported.filter((row) => row.period.granularity === "year").length,
    yearToDate: reported.filter(
      (row) => row.period.aggregation === "year_to_date",
    ).length,
    weekly: reported.filter((row) => row.period.granularity === "week").length,
    monthly: reported.filter((row) => row.period.granularity === "month")
      .length,
  },
};
const mexico = withSharedInfluenza(
  read("src/data/surveillance/mexico-influenza.json"),
  "mexico",
);
const mexicoDetails = {};
const mexicoMap = {
  schemaVersion: 1,
  defaultPeriodEnd: mexico.defaultPeriodEnd,
  periods: mexico.periods,
  metricName: mexico.metricName,
  source: mexico.source,
  observations: mexico.observations.map((row) => {
    const id = `${row.periodEnd}:${row.patientSetting}:${row.areaId}`;
    mexicoDetails[id] = {
      ...row,
      shared: pick(row.shared, ["value", "provenance"]),
    };
    return {
      ...pick(row, [
        "areaId",
        "periodStart",
        "periodEnd",
        "patientSetting",
        "status",
        "value",
        "confirmed",
        "classified",
      ]),
      shared: { value: row.shared.value },
      detailId: id,
    };
  }),
};
const { observations: mexicoRows, ...mexicoCatalog } = mexicoMap;
const files = {
  "influenza.json": fluMap,
  "influenza-details.json": influenzaDetails,
  "dengue.json": dengueMap,
  "dengue-details.json": dengueDetails,
  "mexico-catalog.json": mexicoCatalog,
};
const mexicoLoaders = {};
for (const period of mexico.periods) {
  const end = period.periodEnd;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end))
    throw new Error("Invalid Mexico period filename");
  const rows = mexicoRows.filter((row) => row.periodEnd === end);
  files[`mexico/${end}.json`] = rows;
  files[`mexico-details/${end}.json`] = Object.fromEntries(
    rows.map((row) => [row.detailId, mexicoDetails[row.detailId]]),
  );
  mexicoLoaders[`mexico:${end}`] = `mexico/${end}.json`;
  mexicoLoaders[`mexicoDetails:${end}`] = `mexico-details/${end}.json`;
}
const directory = new URL("../src/data/maps/", import.meta.url);
fs.mkdirSync(directory, { recursive: true });
// Serialize every candidate before replacing outputs. Source adapters validate before serving.
const outputs = await Promise.all(
  Object.entries(files).map(async ([name, value]) => [
    new URL(name, directory),
    await format(JSON.stringify(value), { parser: "json" }),
  ]),
);
for (const [path, contents] of outputs) {
  fs.mkdirSync(new URL(".", path), { recursive: true });
  fs.writeFileSync(`${path.pathname}.tmp`, contents);
}
for (const [path, contents] of outputs) {
  fs.renameSync(`${path.pathname}.tmp`, path);
  if (
    !path.pathname.includes("mexico/") &&
    !path.pathname.includes("mexico-details/")
  )
    console.log(
      `${path.pathname.split("/").at(-1)}: ${Buffer.byteLength(contents).toLocaleString()} bytes`,
    );
}

const loaderSource = `// Generated by prepare:maps. Imports remain lazy, one onset week at a time.\nexport const mexicoLoaders = {\n${Object.entries(
  mexicoLoaders,
)
  .map(
    ([key, path]) =>
      `  ${JSON.stringify(key)}: () => import(${JSON.stringify("./" + path)}).then((module) => module.default),`,
  )
  .join("\n")}\n};\n`;
fs.writeFileSync(
  new URL("mexico-loaders.js", directory),
  await format(loaderSource, { parser: "babel" }),
);
