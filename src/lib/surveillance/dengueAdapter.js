import { validatePahoReportingDates } from "./pahoCalendar.js";
import { seriesIdentity, acceptBundle } from "./contracts.js";

// Only source-reported values; cumulative totals are never differenced.
export function adaptDengue(input, aggregation = "interval") {
  if (!["interval", "year_to_date"].includes(aggregation))
    throw new Error("Unsupported aggregation");
  validatePahoReportingDates(input);
  const id = input.source.id;
  const runId = `${id}:${input.artifactHash}:adapter-2`;
  const definitionId = `${id}:suspected:1`;
  const locations = input.observations.map((row) => ({
    id: `country:${row.countryCode}`,
    name: row.countryName,
    level: "country",
    parentId: null,
    externalCodes: { iso3: row.countryCode },
  }));
  const series = locations.map((location) => {
    const s = {
      datasetId: id,
      diseaseId: "dengue",
      metricId: "dengue_suspected_cases",
      locationId: location.id,
      definitionId,
      dimensions: {},
    };
    return { ...s, id: seriesIdentity(s) };
  });
  const bundle = {
    schemaVersion: 1,
    sources: [input.source],
    locations,
    datasets: [
      {
        id,
        sourceId: id,
        diseaseId: "dengue",
        metricIds: ["dengue_suspected_cases"],
        coverage:
          "Americas/national; only countries and territories in report Table 1",
        dimensions: [],
        refreshPolicy: "manual report; not scheduled",
        license: input.adaptation?.license ?? null,
        attribution: input.adaptation ?? null,
        permittedUse: input.reuseReview?.confirmedUseContext ?? null,
      },
    ],
    definitions: [
      {
        id: definitionId,
        version: 1,
        caseClassification: input.definition,
        surveillanceSetting: "National reporting to PLISA",
        populationScope: "Reporting countries and territories",
        methodology: "Source-reported Table 1; preliminary and revisable",
      },
    ],
    series,
    runs: [
      {
        id: runId,
        datasetId: id,
        retrievedAt: input.retrievedOn,
        sourcePublishedAt: input.sourcePublishedAt,
        artifactHash: input.artifactHash,
        artifactReference: input.artifactReference,
        adapterVersion: "2",
        status: input.accepted ? "accepted" : "quarantined",
        acceptedAt: input.accepted ? (input.acceptedAt ?? null) : null,
      },
    ],
    observations: input.observations.map((row, index) => {
      const value =
        aggregation === "interval" ? row.weeklyCases : row.cumulativeCases;
      return {
        schemaVersion: 1,
        id: `${runId}:${aggregation}:${row.countryCode}`,
        seriesId: series[index].id,
        period: {
          start:
            aggregation === "interval"
              ? input.periodStart
              : (input.accumulationStart ?? null),
          end: input.periodEnd,
          granularity: "week",
          aggregation,
          dateBasis: "unspecified",
          calendar: input.calendar ?? "PAHO reported EW (dates unresolved)",
          year: input.reportingYear,
          week: input.reportingWeek,
        },
        value: value ?? null,
        status: value == null ? "missing" : "reported",
        provisional: true,
        components: null,
        provenance: {
          ingestionRunId: runId,
          sourceRecordLocator: `Table 1, ${row.countryName}, ${aggregation === "interval" ? "Cases for the Week" : "Cumulative Cases"}`,
          valueOrigin: "source_reported",
          calculationVersion: null,
          reportingPeriodEvidence: input.periodResolution ?? null,
        },
        qualityFlags: [
          ...(input.periodResolution?.dateOrigin === "calendar_derived"
            ? ["calendar_derived_dates"]
            : []),
          ...(!input.accepted ? ["publication_gate_pending"] : []),
        ],
        sourceDetails: row,
      };
    }),
  };
  return bundle;
}
export function publishDengue(input, aggregation) {
  if (!input.accepted || input.publicationBlockers?.length)
    throw new Error("PAHO country sample has unresolved publication gates");
  if (
    input.reuseReview?.status !== "cleared_noncommercial" ||
    input.reuseReview?.confirmedUseContext !== "personal_noncommercial" ||
    input.source.license?.id !== "CC-BY-NC-SA-3.0-IGO" ||
    input.adaptation?.license?.id !== "CC-BY-NC-SA-4.0" ||
    !input.adaptation?.citation ||
    !input.adaptation?.disclaimer ||
    !input.adaptation?.changes ||
    !input.reuseReview?.policyUrl ||
    !input.acceptedAt
  )
    throw new Error(
      "PAHO reuse clearance and attribution are required for noncommercial publication",
    );
  return acceptBundle(adaptDengue(input, aggregation));
}
