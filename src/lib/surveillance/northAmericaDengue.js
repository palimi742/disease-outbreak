import { acceptBundle, seriesIdentity } from "./contracts.js";

const usStates = new Set(
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(
    " ",
  ),
);
const territories = new Set(["AS", "GU", "MP", "PR", "VI"]);
const travelStatuses = ["All", "Locally acquired", "Travel associated"];
const count = (value) => {
  if (!/^\d+$/.test(String(value))) throw new Error("Invalid or missing count");
  const result = Number(value);
  if (!Number.isSafeInteger(result)) throw new Error("Unsafe count");
  return result;
};

// Retain the source's travel strata, but never add All to its component strata.
export function cdcNationalDengue(rows, summary, metadata) {
  const seen = new Set();
  const totals = Object.fromEntries(travelStatuses.map((key) => [key, 0]));
  const national = { ...totals };
  const jurisdiction = new Map();
  for (const row of rows) {
    if (
      String(row.Year) !== "2026" ||
      !travelStatuses.includes(row["Travel status"]) ||
      !(usStates.has(row.Jurisdiction) || territories.has(row.Jurisdiction))
    )
      throw new Error("Unknown CDC year, travel status or jurisdiction");
    const key = `${row.Jurisdiction}:${row["Travel status"]}`;
    if (seen.has(key)) throw new Error("Duplicate CDC jurisdiction/travel row");
    seen.add(key);
    const value = count(row.Count);
    totals[row["Travel status"]] += value;
    if (usStates.has(row.Jurisdiction)) national[row["Travel status"]] += value;
    if (!jurisdiction.has(row.Jurisdiction))
      jurisdiction.set(row.Jurisdiction, {});
    jurisdiction.get(row.Jurisdiction)[row["Travel status"]] = value;
  }
  for (const values of jurisdiction.values()) {
    if (
      values.All !==
      (values["Locally acquired"] ?? 0) + (values["Travel associated"] ?? 0)
    )
      throw new Error("CDC travel strata do not reconcile");
  }
  const cutoff = new Date(`${metadata.sourceDataAsOf}T00:00:00Z`);
  if (
    Number.isNaN(cutoff.valueOf()) ||
    metadata.sourceDataAsOf.slice(0, 4) !== "2026"
  )
    throw new Error("Invalid CDC cutoff");
  const cutoffLabel = cutoff
    .toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(",", "");
  if (summary.length !== travelStatuses.length)
    throw new Error("Incomplete CDC summary");
  for (const status of travelStatuses) {
    const records = summary.filter((r) => r["Travel status"] === status);
    const row = records[0];
    if (
      records.length !== 1 ||
      String(row.Year) !== "2026" ||
      row.Cutoff !== cutoffLabel ||
      count(row["Reported cases"]) !== totals[status] ||
      count(row.Jurisdictions) !==
        rows.filter((r) => r["Travel status"] === status).length
    )
      throw new Error("CDC export/summary/cutoff mismatch");
  }
  if (
    national.All !==
    national["Locally acquired"] + national["Travel associated"]
  )
    throw new Error("CDC national strata mismatch");
  return {
    countryCode: "USA",
    countryName: "United States of America",
    value: national.All,
    metricId: "dengue_confirmed_probable_cases",
    period: {
      start: "2026-01-01",
      end: metadata.sourceDataAsOf,
      granularity: "irregular",
      aggregation: "year_to_date",
      dateBasis: "unspecified",
      calendar: "CDC reporting year and export cutoff",
      year: 2026,
    },
    provisional: true,
    reportLabel: "Year-to-date report",
    coverageNote:
      "50 states and DC; territories excluded. Includes locally acquired and travel-associated cases. National total, not state data.",
    breakdown: {
      locallyAcquired: national["Locally acquired"],
      travelAssociated: national["Travel associated"],
      statesAndDc: national.All,
      territories: totals.All - national.All,
      allJurisdictions: totals.All,
    },
    sourceRows: rows.map((row) => ({ ...row })),
    recordLocator:
      "Cases_by_Jurisdiction_Current.csv: Year=2026, Travel status=All, 50 states and DC; reconciled to Data_Bites_Current.csv",
    valueOrigin: "computed",
    calculationVersion: "sum-states-dc-all-1",
  };
}

// Publish only explicit state counts; an absent state row stays unavailable.
export function cdcStateDengue(rows, summary, metadata, stateNames) {
  const national = cdcNationalDengue(rows, summary, metadata);
  if (
    Object.keys(stateNames).length !== usStates.size ||
    [...usStates].some((code) => !stateNames[code])
  )
    throw new Error("Incomplete CDC state geometry crosswalk");
  return [...usStates].map((code) => {
    const sourceRows = rows.filter((row) => row.Jurisdiction === code);
    const all = sourceRows.find((row) => row["Travel status"] === "All");
    const strata = (status) => {
      const row = sourceRows.find((row) => row["Travel status"] === status);
      return row ? count(row.Count) : null;
    };
    return {
      countryCode: "USA",
      countryName: "United States of America",
      areaId: `US-${code}`,
      locationName: stateNames[code],
      value: all ? count(all.Count) : null,
      metricId: national.metricId,
      period: national.period,
      provisional: true,
      reportLabel: "State year-to-date report",
      methodology:
        "Retains this state/DC jurisdiction’s source-reported count and available travel strata. Missing state rows or travel strata are not invented as reported zeros. Cases are assigned by residence, not exposure location.",
      coverageNote: `${stateNames[code]} residents. Includes locally acquired and travel-associated cases; residence is not the place of infection. Provisional.${all ? "" : " No state count supplied in this CDC export; this is not an observed zero."}`,
      breakdown: all
        ? {
            locallyAcquired: strata("Locally acquired"),
            travelAssociated: strata("Travel associated"),
          }
        : null,
      sourceRows: sourceRows.map((row) => ({ ...row })),
      recordLocator: `Cases_by_Jurisdiction_Current.csv: Year=2026, Jurisdiction=${code}, Travel status=All${all ? "" : " (not listed)"}`,
      valueOrigin: "source_reported",
      calculationVersion: null,
    };
  });
}

// Parse only the first explicitly identified dengue table, not nearby Zika tables.
export function phacAnnualDengue(html) {
  const table = [...html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)]
    .map((match) => match[0])
    .find((text) =>
      /Table 1: Number of laboratory-based cases of travel-related dengue/.test(
        text,
      ),
    );
  if (!table || !/2012[–-]2025/.test(table))
    throw new Error("PHAC dengue table not found");
  const records = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].flatMap(
    (match) => {
      const cells = [...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(
        (cell) =>
          cell[1]
            .replace(/<[^>]*>/g, "")
            .trim()
            .replaceAll(",", ""),
      );
      if (!cells.length) return [];
      if (cells.length !== 3) throw new Error("Changed PHAC columns");
      return [
        {
          year: count(cells[0]),
          cases: count(cells[1]),
          personsTested: count(cells[2]),
        },
      ];
    },
  );
  if (
    records.length !== 14 ||
    new Set(records.map((r) => r.year)).size !== 14 ||
    records.some(
      (row, i) => row.year !== 2012 + i || row.cases > row.personsTested,
    )
  )
    throw new Error("Incomplete/invalid PHAC annual table");
  const latest = records.at(-1);
  return {
    countryCode: "CAN",
    countryName: "Canada",
    value: latest.cases,
    metricId: "dengue_travel_laboratory_cases",
    period: {
      start: `${latest.year}-01-01`,
      end: `${latest.year}-12-31`,
      granularity: "year",
      aggregation: "interval",
      dateBasis: "unspecified",
      calendar:
        "Gregorian; earliest available collection, receipt or onset date",
      year: latest.year,
    },
    provisional: null,
    reportLabel: "Historical annual report",
    coverageNote:
      "2025 travel-related laboratory cases identified at NML only. Limited testing coverage; not all Canadian dengue cases or local transmission. National study, not provincial data.",
    personsTested: latest.personsTested,
    sourceRows: records,
    recordLocator:
      "Table 1, 2025 row, Number of laboratory-based cases; footnotes a, b and c",
    valueOrigin: "source_reported",
    calculationVersion: null,
  };
}

export function adaptNorthAmericaDengue(row, profile, stateRows = []) {
  const id = profile.source.id;
  const definitionId = `${id}:definition:1`;
  const adapterVersion = stateRows.length ? "2" : "1";
  const runId = `${id}:${profile.artifactHash}:adapter-${adapterVersion}`;
  const locationId = `country:${row.countryCode}`;
  const stream = {
    datasetId: id,
    diseaseId: "dengue",
    metricId: row.metricId,
    locationId,
    definitionId,
    dimensions: {},
  };
  const series = { ...stream, id: seriesIdentity(stream) };
  const bundle = {
    schemaVersion: 1,
    metadata: profile,
    sources: [profile.source],
    locations: [
      {
        id: locationId,
        name: row.countryName,
        level: "country",
        parentId: null,
        externalCodes: { iso3: row.countryCode },
      },
    ],
    datasets: [
      {
        id,
        sourceId: id,
        diseaseId: "dengue",
        metricIds: [row.metricId],
        coverage: row.coverageNote,
        dimensions: [],
        refreshPolicy: "manual verified snapshot; not scheduled",
      },
    ],
    definitions: [
      {
        id: definitionId,
        version: 1,
        caseClassification: profile.definition,
        surveillanceSetting: profile.surveillanceSetting,
        populationScope: row.coverageNote,
        methodology: profile.methodology,
      },
    ],
    series: [series],
    runs: [
      {
        id: runId,
        datasetId: id,
        retrievedAt: profile.retrievedAt,
        sourcePublishedAt: profile.sourcePublishedAt,
        artifactHash: profile.artifactHash,
        artifactReference: profile.artifactReference,
        adapterVersion,
        status: "accepted",
        acceptedAt: null,
      },
    ],
    observations: [
      {
        schemaVersion: 1,
        id: `${runId}:${row.countryCode}`,
        seriesId: series.id,
        period: row.period,
        value: row.value,
        status: "reported",
        provisional: row.provisional,
        components: null,
        provenance: {
          ingestionRunId: runId,
          sourceRecordLocator: row.recordLocator,
          valueOrigin: row.valueOrigin,
          calculationVersion: row.calculationVersion,
          periodEvidence: profile.periodEvidence,
        },
        qualityFlags: [
          "different_reporting_window",
          ...(row.countryCode === "CAN"
            ? ["historical", "partial_laboratory_coverage", "mixed_date_basis"]
            : ["provisional", "territories_excluded"]),
        ],
        sourceDetails: row,
      },
    ],
  };
  if (stateRows.length) {
    const stateDefinitionId = `${id}:state-definition:1`;
    bundle.definitions.push({
      ...bundle.definitions[0],
      id: stateDefinitionId,
      populationScope:
        "Residents of each reporting US state or DC; not location of exposure",
      methodology:
        "Retain each explicit CDC jurisdiction count and travel stratum. Absent states/strata remain unavailable rather than becoming zero.",
    });
    bundle.datasets[0].coverage =
      "50 states and DC; national aggregate and state-specific reports, territories excluded";
    for (const state of stateRows) {
      const stateStream = {
        ...stream,
        locationId: state.areaId,
        definitionId: stateDefinitionId,
      };
      const stateSeries = { ...stateStream, id: seriesIdentity(stateStream) };
      bundle.locations.push({
        id: state.areaId,
        name: state.locationName,
        level: "subnational",
        parentId: locationId,
        externalCodes: { iso3: "USA", subdivision: state.areaId },
      });
      bundle.series.push(stateSeries);
      bundle.observations.push({
        ...bundle.observations[0],
        id: `${runId}:${state.areaId}`,
        seriesId: stateSeries.id,
        value: state.value,
        status: state.value === null ? "missing" : "reported",
        provenance: {
          ...bundle.observations[0].provenance,
          sourceRecordLocator: state.recordLocator,
          valueOrigin: "source_reported",
          calculationVersion: null,
        },
        qualityFlags: [
          "provisional",
          ...(state.value === null ? ["not_listed_in_source"] : []),
        ],
        sourceDetails: state,
      });
    }
  }
  return acceptBundle(bundle);
}
