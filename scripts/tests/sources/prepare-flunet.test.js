import test from "node:test";
import assert from "node:assert/strict";
import { parseFlunet, prepareFlunet } from "../../prepare/prepare-flunet.js";

const row = (overrides = {}) => ({
  COUNTRY_CODE: "BRA",
  COUNTRY_AREA_TERRITORY: "Brazil",
  ISO_WEEKSTARTDATE: "2026-11-02",
  ISO_YEAR: "2026",
  ISO_WEEK: "45",
  INF_ALL: "10",
  INF_NEGATIVE: "",
  SPEC_PROCESSED_NB: "100",
  INF_A: "8",
  INF_B: "2",
  ORIGIN_SOURCE: "SENTINEL",
  PSOURCE_PPOS_INF: "1",
  ...overrides,
});
const observation = (rows) => prepareFlunet(rows).observations[0];

test("keeps sources separate and counts countries once in overall coverage", () => {
  const result = prepareFlunet([
    row(),
    row({ ORIGIN_SOURCE: "NONSENTINEL", INF_ALL: "90", PSOURCE_PPOS_INF: "" }),
  ]);
  assert.equal(result.observations.length, 2);
  const sentinel = result.observations.find(
    (r) => r.surveillanceSource === "SENTINEL",
  );
  const other = result.observations.find(
    (r) => r.surveillanceSource === "NONSENTINEL",
  );
  assert.equal(sentinel.positivity, 10);
  assert.equal(other.positivity, 90);
  assert.equal(other.preferredForPositivity, false);
  assert.equal(other.status, "valid");
  assert.equal(result.coverageByWeek[0].validCountries, 1);
  assert.equal(result.coverageByWeek[0].reportingCountries, 1);
  assert.equal(result.coverageByWeek[0].bySource.SENTINEL.validCountries, 1);
  assert.equal(result.coverageByWeek[0].bySource.NONSENTINEL.validCountries, 1);
});

test("distinguishes missing counts, true zero detections, and zero tests", () => {
  assert.equal(observation([row({ INF_ALL: "" })]).positivity, null);
  assert.equal(observation([row({ INF_ALL: "" })]).detections, null);
  assert.equal(observation([row({ INF_ALL: "0" })]).positivity, 0);
  assert.equal(
    observation([row({ SPEC_PROCESSED_NB: "0" })]).status,
    "zero_processed",
  );
});

test("removes exact duplicates but flags different records for the same source", () => {
  const result = prepareFlunet([row(), row()]);
  assert.equal(result.preprocessing.exactDuplicatesRemoved, 1);
  assert.equal(result.observations.length, 1);
  assert.equal(result.observations[0].positivity, 10);
  const conflict = observation([row(), row({ INF_ALL: "11" })]);
  assert.equal(conflict.status, "conflicting_source_records");
  assert.equal(conflict.positivity, null);
  assert.equal(conflict.surveillanceSource, "SENTINEL");
  assert.equal(conflict.preferredForPositivity, null);
});

test("compares all columns for duplicates, including unused comments", () => {
  const result = prepareFlunet([
    row({ WCR_COMMENT: "a" }),
    row({ WCR_COMMENT: "b" }),
  ]);
  assert.equal(result.preprocessing.exactDuplicatesRemoved, 0);
  assert.equal(result.observations[0].status, "conflicting_source_records");
});

test("preserves undefined surveillance separately and rejects unknown source types", () => {
  assert.equal(
    observation([row({ ORIGIN_SOURCE: "NOTDEFINED" })]).surveillanceSource,
    "NOTDEFINED",
  );
  assert.throws(
    () => prepareFlunet([row({ ORIGIN_SOURCE: "typo" })]),
    /Unknown surveillance/,
  );
});

test("rejects impossible percentages and malformed counts", () => {
  assert.equal(
    observation([row({ INF_ALL: "101" })]).status,
    "detections_exceed_processed",
  );
  assert.equal(observation([row({ INF_ALL: "101" })]).positivity, null);
  assert.equal(observation([row({ INF_ALL: "-1" })]).status, "invalid_counts");
});

test("parses quoted CSV and NUL bytes without editing the input", () => {
  const example = row({ COUNTRY_AREA_TERRITORY: "Country, area\nname" });
  const csv =
    Object.keys(example).join(",") +
    "\n" +
    Object.values(example)
      .map((value) => `"${value}"`)
      .join(",") +
    "\0";
  const parsed = parseFlunet(csv);
  assert.equal(parsed.nulBytesRemoved, 1);
  assert.equal(parsed.rows[0].COUNTRY_AREA_TERRITORY, "Country, area\nname");
  assert.throws(() => parseFlunet("COUNTRY_CODE\nBRA"), /Missing CSV columns/);
});

test("enforces a calendar window and validates ISO weeks", () => {
  const result = prepareFlunet(
    [row(), row({ ISO_WEEKSTARTDATE: "2026-11-16", ISO_WEEK: "47" })],
    { weeks: 2 },
  );
  assert.equal(result.observations.length, 1);
  assert.equal(result.window.cutoff, "2026-11-09");
  assert.throws(() => prepareFlunet([row({ ISO_WEEK: "1" })]), /Inconsistent/);
  assert.throws(
    () => prepareFlunet([row({ ISO_WEEKSTARTDATE: "2026-02-30" })]),
    /Invalid/,
  );
});

test("prefers results and records disagreement with processed specimens", () => {
  const r = observation([row({ INF_NEGATIVE: "30" })]);
  assert.equal(r.positivity, 25);
  assert.equal(r.denominatorValue, 40);
  assert.equal(r.denominatorMethod, "positive_plus_negative");
  assert.equal(r.denominatorMismatch, true);
  assert.equal(r.negative, 30);
  assert.equal(r.processed, 100);
});

test("uses results even when processed is missing or below detections", () => {
  for (const processed of ["", "0", "5"]) {
    const r = observation([
      row({ INF_NEGATIVE: "90", SPEC_PROCESSED_NB: processed }),
    ]);
    assert.equal(r.status, "valid");
    assert.equal(r.positivity, 10);
  }
});

test("falls back only for missing negatives and preserves genuine zeros", () => {
  const fallback = observation([row()]);
  assert.equal(fallback.denominatorMethod, "processed_specimens");
  assert.equal(fallback.denominatorValue, 100);
  assert.equal(fallback.denominatorMismatch, null);
  assert.equal(observation([row({ INF_NEGATIVE: "0" })]).positivity, 100);
  assert.equal(
    observation([row({ INF_ALL: "0", INF_NEGATIVE: "90" })]).positivity,
    0,
  );
  const empty = observation([row({ INF_ALL: "0", INF_NEGATIVE: "0" })]);
  assert.equal(empty.status, "zero_results");
  assert.equal(empty.positivity, null);
  assert.equal(empty.denominatorMethod, null);
  assert.equal(
    observation([row({ INF_NEGATIVE: "bad" })]).status,
    "invalid_counts",
  );
});
