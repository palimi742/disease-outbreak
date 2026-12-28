import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  adaptCdcMeasles,
  cdcMeaslesDiagnostics,
} from "../../../src/lib/surveillance/cdcMeasles.js";
import { validateBundle } from "../../../src/lib/surveillance/contracts.js";

const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(path, import.meta.url)));
const metadata = read("../../../data/raw/cdc/measles/provenance.json");
const geometry = read("../../../src/data/geography/north-america-regions.json");

// All counts below are synthetic. Real geometry names exercise the crosswalk
// without requiring local downloads or exposing actual surveillance rows.
function fixture() {
  const names = geometry.objects.regions.geometries
    .filter((g) => g.properties.adm0_a3 === "USA")
    .map((g) => g.properties.name);
  names.push("New York City");
  return {
    general: { introText: metadata.cutoffLabel },
    dataFileName: metadata.dataFileName,
    data: ["2024", "2025", "2026", "Cases in the last 4 weeks"].flatMap(
      (year) =>
        names.map((geography) => ({
          geography,
          year,
          cases_calendar_year:
            year === "2026" ? (geography === "Texas" ? "0" : "2") : "500",
          cases_2026: geography === "Texas" ? "0" : "2",
        })),
    ),
  };
}
const adapt = (raw = fixture()) => adaptCdcMeasles(raw, metadata, geometry);
const current = (raw) =>
  raw.data.find((r) => r.year === "2026" && r.geography === "Texas");

test("selects one YTD group and preserves literal values, scope and provenance", () => {
  const raw = fixture();
  const bundle = adapt(raw);
  assert.deepEqual(validateBundle(bundle), []);
  assert.deepEqual(cdcMeaslesDiagnostics(bundle), {
    jurisdictions: 52,
    positiveReports: 51,
    explicitZeros: 1,
    residentTotal: 102,
    mappedReports: 50,
    mappedZeros: 1,
    unmappedReports: 2,
  });
  assert.equal(bundle.datasets[0].localOnly, true);
  assert.equal(
    bundle.series.every(
      (s) => s.metricId === "measles_cdc_confirmed_resident_cases",
    ),
    true,
  );
  assert.equal(
    bundle.series.some((s) => s.locationId === "country:USA"),
    false,
  );
  for (const observation of bundle.observations) {
    const index = Number(
      observation.provenance.sourceRecordLocator.match(/\d+/)[0],
    );
    assert.equal(raw.data[index].year, "2026");
    assert.equal(
      observation.value,
      Number(raw.data[index].cases_calendar_year),
    );
    assert.equal(
      observation.sourceDetails.cases_calendar_year,
      raw.data[index].cases_calendar_year,
    );
    assert.equal(observation.provenance.valueOrigin, "source_reported");
    assert.equal(observation.provenance.calculationVersion, null);
    assert.equal(observation.provisional, true);
    assert.deepEqual(observation.period, {
      start: "2026-01-04",
      end: "2026-12-17",
      granularity: "irregular",
      aggregation: "year_to_date",
      dateBasis: "onset",
      calendar: "CDC epidemiological year; reporting cutoff",
      year: 2026,
    });
  }
});

test("New York and NYC remain separate unmapped jurisdiction observations", () => {
  const bundle = adapt();
  assert.equal(
    bundle.locations.some((l) => l.id === "US-NY"),
    false,
  );
  const ny = bundle.locations.find(
    (l) => l.externalCodes.cdcJurisdiction === "New York",
  );
  const city = bundle.locations.find(
    (l) => l.externalCodes.cdcJurisdiction === "New York City",
  );
  assert.notEqual(ny.id, city.id);
  for (const location of [ny, city]) {
    assert.equal(location.externalCodes.subdivision, undefined);
    const stream = bundle.series.find((s) => s.locationId === location.id);
    assert.equal(
      bundle.observations.find((r) => r.seriesId === stream.id).value,
      2,
    );
  }
});

test("rejects missing, malformed or inconsistent selected counts instead of inventing zeros", () => {
  for (const value of ["", null, "-1", "1.5", " 0", 0, "9007199254740992"]) {
    const raw = fixture();
    current(raw).cases_calendar_year = value;
    assert.throws(() => adapt(raw), /Invalid or missing/);
  }
  const raw = fixture();
  current(raw).cases_2026 = "8";
  assert.throws(() => adapt(raw), /disagree/);
});

test("rejects changed cutoff, duplicate jurisdiction, wrong geography and truncated rows", () => {
  for (const mutate of [
    (raw) => {
      raw.general.introText = "As of December 18, 2026";
    },
    (raw) => {
      current(raw).geography = "New York";
    },
    (raw) => {
      current(raw).geography = "Unknown";
    },
    (raw) => {
      raw.data.pop();
    },
  ]) {
    const raw = fixture();
    mutate(raw);
    assert.throws(() => adapt(raw));
  }
  assert.throws(
    () =>
      adaptCdcMeasles(
        fixture(),
        {
          ...metadata,
          reuseReview: {
            status: "published",
            publicRedistributionCleared: true,
          },
        },
        geometry,
      ),
    /provenance/,
  );
});
