import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { adaptPhacMeasles } from "../../../src/lib/surveillance/phacMeasles.js";
import { validateBundle } from "../../../src/lib/surveillance/contracts.js";

const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(path, import.meta.url)));
const metadata = read("../../../data/raw/phac/measles/provenance.json");
const geometry = read("../../../src/data/geography/north-america-regions.json");
// Synthetic counts only; no local archive needed to run the tests.
const codes = [
  ["48", "Alberta"],
  ["59", "British Columbia"],
  ["46", "Manitoba"],
  ["13", "New Brunswick"],
  ["10", "Newfoundland and Labrador"],
  ["61", "Northwest Territories"],
  ["12", "Nova Scotia"],
  ["62", "Nunavut"],
  ["35", "Ontario"],
  ["11", "Prince Edward Island"],
  ["24", "Quebec"],
  ["47", "Saskatchewan"],
  ["60", "Yukon"],
];
const weekKey = "Epidemiological week of rash onset";
function fixture() {
  const geographic = [...codes, ["82", "International visitors"]].map(
    ([pruid, pt_name]) => ({
      pruid,
      pt_name,
      num_new_cases: "0",
      num_cases: pruid === "60" ? "0" : pruid === "82" ? "1" : "2",
      last_onset_epi_week: pruid === "60" ? "" : "1",
    }),
  );
  const globals = Object.entries({
    report_year: "2026",
    report_week: "49",
    week_start: "2026-12-06",
    week_end: "2026-12-12",
    measles_annual_total: "25",
    measles_annual_confirm: "20",
    measles_annual_probable: "5",
    measles_annual_int: "1",
    measles_annual_pt_count: "12",
    measles_new_can: "0",
    measles_new_int: "0",
    measles_new_total: "0",
    measles_new_confirm: "0",
    measles_new_probable: "0",
    measles_latest_week_onset: "1",
  }).map(([key, value]) => ({
    "Full description": "",
    "Variable name": key,
    Value: value,
    Value_fr: "",
    Comments: "",
  }));
  const weekly = [
    ...Array.from({ length: 53 }, (_, i) => String(i + 1)),
    "TOTAL",
  ].map((week) => {
    const row = { [weekKey]: week };
    for (const [code, name] of codes)
      row[`${code}: ${name}`] =
        Number(week) > 49
          ? ""
          : week === "1" || week === "TOTAL"
            ? code === "60"
              ? "0"
              : "2"
            : "0";
    row["01: Canada"] = week === "1" || week === "TOTAL" ? "24" : "0";
    return row;
  });
  return { geographic, globals, weekly, updateDate: metadata.sourceUpdate };
}
const adapt = (raw = fixture(), m = metadata, g = geometry) =>
  adaptPhacMeasles(raw, m, g);

test("preserves all 13 literal regional totals, source scope and provenance without a national or visitor series", () => {
  const raw = fixture();
  const { bundle, diagnostics } = adapt(raw);
  assert.deepEqual(validateBundle(bundle), []);
  assert.deepEqual(diagnostics, {
    jurisdictions: 13,
    positiveReports: 12,
    explicitZeros: 1,
    regionalTotal: 24,
    internationalVisitors: 1,
    overallTotal: 25,
    mappedReports: 13,
    mappedZeros: 1,
    unmappedReports: 0,
    weeklyRows: 49,
  });
  assert.equal(bundle.datasets[0].localOnly, true);
  assert.equal(bundle.series.length, 13);
  assert.ok(
    bundle.series.every(
      (s) =>
        s.locationId.startsWith("CA-") &&
        s.metricId === "measles_phac_confirmed_probable_cases",
    ),
  );
  for (const observation of bundle.observations) {
    const index =
      Number(observation.provenance.sourceRecordLocator.split(":").at(-1)) - 2;
    assert.deepEqual(observation.sourceDetails, raw.geographic[index]);
    assert.equal(observation.value, Number(raw.geographic[index].num_cases));
    assert.equal(observation.provenance.valueOrigin, "source_reported");
    assert.equal(observation.provenance.calculationVersion, null);
    assert.equal(observation.period.start, "2026-01-04");
    assert.equal(observation.period.end, "2026-12-12");
    assert.equal(observation.period.aggregation, "year_to_date");
    assert.equal(observation.provisional, true);
  }
  assert.ok(
    bundle.observations
      .find((o) => o.value === 0)
      .qualityFlags.includes("literal_source_zero"),
  );
  assert.ok(
    bundle.observations
      .find((o) => o.sourceDetails.pruid === "24")
      .qualityFlags.includes("temporary_residence_scope"),
  );
});
test("rejects missing, suppressed, invalid and inconsistent geographic rows rather than manufacturing zeros", () => {
  for (const value of ["", "S", "-1", "1.5", "9007199254740992"]) {
    const raw = fixture();
    raw.geographic[0].num_cases = value;
    assert.throws(() => adapt(raw), /count/);
  }
  for (const mutate of [
    (r) => r.geographic.pop(),
    (r) => r.geographic.push({ ...r.geographic[0] }),
    (r) => (r.geographic[0].pt_name = "Ontario"),
    (r) => (r.geographic[0].last_onset_epi_week = "50"),
  ]) {
    const raw = fixture();
    mutate(raw);
    assert.throws(() => adapt(raw));
  }
});
test("rejects changed source date, classification totals and invalid geometry", () => {
  const raw = fixture();
  raw.updateDate = "2026-12-22 15:00:00";
  assert.throws(() => adapt(raw), /provenance/);
  const totals = fixture();
  totals.globals.find(
    (r) => r["Variable name"] === "measles_annual_confirm",
  ).Value = "21";
  assert.throws(() => adapt(totals), /dashboard totals/);
  const g = structuredClone(geometry);
  g.objects.regions.geometries.find((r) => r.id === "CA-QC").id = "CA-XX";
  assert.throws(() => adapt(fixture(), metadata, g), /crosswalk/);
});
test("rejects mismatched weekly evidence, duplicates, and populated future weeks", () => {
  for (const mutate of [
    (r) => (r.weekly[0]["48: Alberta"] = "3"),
    (r) => (r.weekly[49]["48: Alberta"] = "0"),
    (r) => (r.weekly.at(-1)["48: Alberta"] = "3"),
    (r) => (r.weekly[1][weekKey] = "1"),
    (r) => r.weekly.pop(),
  ]) {
    const raw = fixture();
    mutate(raw);
    assert.throws(() => adapt(raw));
  }
});

test("private Canadian candidate preserves the published baseline and rejects prepared value drift", async () => {
  const { buildUsRegionalSnapshots } =
    await import("../../snapshots/build-snapshots.js");
  const { buildPhacMeaslesCandidate } =
    await import("../../snapshots/build-phac-measles-candidate.js");
  const raw = fixture();
  const { bundle, diagnostics } = adapt(raw);
  const pinned = { ...metadata, expectedDiagnostics: diagnostics };
  const local = { localOnly: true, metadata: pinned, bundle, diagnostics };
  const baseline = buildUsRegionalSnapshots();
  const candidate = buildPhacMeaslesCandidate(
    baseline,
    local,
    pinned,
    raw,
    geometry,
  );
  const oldMap = baseline.files["measles.json"],
    map = candidate.files["measles.json"];
  assert.deepEqual(map.observations, oldMap.observations);
  assert.deepEqual(
    map.regionalObservations.slice(0, 52),
    oldMap.regionalObservations,
  );
  assert.deepEqual(map.regionalCoverage.USA, oldMap.regionalCoverage.USA);
  assert.equal(map.regionalObservations.length, 65);
  assert.equal(map.regionalCoverage.CAN.mappedReports, 13);
  assert.equal(map.regionalCoverage.CAN.mappedZeros, 1);
  assert.equal(map.localOnly, true);
  assert.equal(candidate.summary.existingUnchangedPayloads, 107);
  for (const [path, payload] of Object.entries(baseline.files)) {
    if (
      ![
        "measles.json",
        "measles-details.json",
        "disease-catalog.json",
      ].includes(path)
    )
      assert.deepEqual(candidate.files[path], payload);
  }
  const tampered = structuredClone(local);
  tampered.bundle.observations[0].value++;
  assert.throws(
    () => buildPhacMeaslesCandidate(baseline, tampered, pinned, raw, geometry),
    /parity/,
  );
});
