import fs from "node:fs";
import { buildPhacMeaslesRelease } from "./build-phac-measles-release.js";
import { buildCdcMeaslesRelease } from "./build-cdc-measles-release.js";
import { buildMeaslesRelease } from "./build-measles-release.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";
import {
  buildDiseaseCatalog,
  DISEASE_CATALOG_PATH,
} from "./build-disease-catalog.js";
import { withSharedInfluenza } from "../../src/lib/surveillance/influenzaAdapters.js";
import {
  hasPositivity,
  nationalObservationsWithFallback,
} from "../../src/lib/influenza.js";
import { latestReliablePeriod } from "../../src/lib/latestData.js";
import { publishDengue } from "../../src/lib/surveillance/dengueAdapter.js";
import { acceptBundle } from "../../src/lib/surveillance/contracts.js";
import {
  worldwideDengueRows,
  regionalDengueRows,
} from "../../src/lib/surveillance/dengueSelection.js";
const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../${path}`, import.meta.url)));
const pick = (row, keys) =>
  Object.fromEntries(
    keys.filter((key) => row[key] !== undefined).map((key) => [key, row[key]]),
  );
export function buildBaselineSnapshots() {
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
  const national = nationalObservationsWithFallback(
    influenza,
    week,
    "SENTINEL",
  );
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
  const dengueBundles = [
    acceptBundle(who),
    publishDengue(paho),
    ...nationalBundles,
  ];
  const nationalDengue = worldwideDengueRows(
    dengueBundles,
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
      annual: reported.filter((row) => row.period.granularity === "year")
        .length,
      yearToDate: reported.filter(
        (row) => row.period.aggregation === "year_to_date",
      ).length,
      weekly: reported.filter((row) => row.period.granularity === "week")
        .length,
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
  const files = {};
  const publications = [];
  // Register each map/detail pair as it is emitted, not in a separate disease list.
  const publishMap = (id, map, details, periodCollections = []) => {
    const resources = {
      map: `${id}.json`,
      details: `${id}-details.json`,
      periodCollections,
    };
    files[resources.map] = map;
    files[resources.details] = details;
    publications.push({ id, resources });
  };
  const mexicoCollection = {
    id: "mexico",
    index: "mexico-catalog.json",
    mapDirectory: "mexico",
    detailDirectory: "mexico-details",
  };
  publishMap(influenza.shared.datasets[0].diseaseId, fluMap, influenzaDetails, [
    mexicoCollection,
  ]);
  publishMap(who.datasets[0].diseaseId, dengueMap, dengueDetails);
  files[mexicoCollection.index] = mexicoCatalog;
  for (const period of mexico.periods) {
    const end = period.periodEnd;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end))
      throw new Error("Invalid Mexico period filename");
    const rows = mexicoRows.filter((row) => row.periodEnd === end);
    files[`${mexicoCollection.mapDirectory}/${end}.json`] = rows;
    files[`${mexicoCollection.detailDirectory}/${end}.json`] =
      Object.fromEntries(
        rows.map((row) => [row.detailId, mexicoDetails[row.detailId]]),
      );
  }
  const bundles = [
    influenza.shared,
    cdc.shared,
    phac.shared,
    mexico.shared,
    ...dengueBundles,
  ];
  files[DISEASE_CATALOG_PATH] = buildDiseaseCatalog(
    files,
    publications,
    bundles,
  );
  const paths = publishedSnapshotPaths(files[DISEASE_CATALOG_PATH], files);
  return {
    files: Object.fromEntries(paths.map((path) => [path, files[path]])),
    bundles,
  };
}

// Keep a reproducible two-disease baseline for comparison and rollback. Normal
// builds and imports include only the reviewed selected Measles extract.
export function buildNationalSnapshots() {
  const baseline = buildBaselineSnapshots();
  const metadata = read("data/raw/who/measles/provenance.json");
  const codes = read("src/data/geography/country-codes.json");
  const world = read("src/data/geography/countries-110m.json");
  const mappedCodes = new Set(
    world.objects.countries.geometries
      .map((g) => g.properties?.adm0_a3 ?? codes[String(g.id).padStart(3, "0")])
      .filter(Boolean),
  );
  const { bundle, map, details } = buildMeaslesRelease(
    read("src/data/surveillance/measles.json"),
    metadata,
    mappedCodes,
  );
  const files = {
    ...baseline.files,
    "measles.json": map,
    "measles-details.json": details,
  };
  const bundles = [...baseline.bundles, bundle];
  const publications = [
    ...baseline.files[DISEASE_CATALOG_PATH].diseases.map(
      ({ id, resources }) => ({ id, resources }),
    ),
    {
      id: "measles",
      resources: {
        map: "measles.json",
        details: "measles-details.json",
        periodCollections: [],
      },
    },
  ];
  files[DISEASE_CATALOG_PATH] = buildDiseaseCatalog(
    files,
    publications,
    bundles,
  );
  const paths = publishedSnapshotPaths(files[DISEASE_CATALOG_PATH], files);
  return {
    files: Object.fromEntries(paths.map((path) => [path, files[path]])),
    bundles,
  };
}

// Normal publication adds the separately reviewed CDC selected extract.
export function buildUsRegionalSnapshots() {
  return buildCdcMeaslesRelease(
    buildNationalSnapshots(),
    read("src/data/surveillance/cdc-measles.json"),
    read("data/raw/cdc/measles/provenance.json"),
  );
}

export function buildSnapshots() {
  return buildPhacMeaslesRelease(
    buildUsRegionalSnapshots(),
    read("src/data/surveillance/phac-measles.json"),
    read("data/raw/phac/measles/provenance.json"),
  );
}
