import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  adaptWhoMeasles,
  selectWhoMeaslesPreview,
  whoMeaslesPeriod,
  WHO_MEASLES_HEADERS,
} from "../../../src/lib/surveillance/whoMeasles.js";
import { validateBundle } from "../../../src/lib/surveillance/contracts.js";

const pinned = JSON.parse(
  fs.readFileSync(
    new URL("../../../data/raw/who/measles/provenance.json", import.meta.url),
  ),
);
const codes = new Set(["USA", "CAN", "MEX"]);
const row = (
  code,
  year,
  month,
  total,
  clinical = total,
  epi = "0",
  lab = "0",
) => [
  "AMR",
  code,
  code,
  year,
  month,
  "0",
  clinical,
  epi,
  lab,
  total,
  null,
  null,
  null,
  null,
  null,
];
function fixture(cells) {
  return {
    headers: [...WHO_MEASLES_HEADERS],
    rows: cells.map((r, i) => ({ rowNumber: i + 2, cells: r })),
  };
}
const adapt = (raw) =>
  adaptWhoMeasles(raw, { ...pinned, recordCount: raw.rows.length }, codes);

test("synthetic counts preserve source values, zeros, blanks, negative historical records and onset period", () => {
  const raw = fixture([
    row("USA", "2026", "08", "12", "2", "3", "7"),
    row("CAN", "2026", "08", "0"),
    row("MEX", "2025", "01", null, null, null, null),
    row("USA", "2025", "02", "-1"),
    row("CAN", "2025", "02", "3", "-1", "0", "4"),
  ]);
  const b = adapt(raw);
  assert.deepEqual(validateBundle(b), []);
  assert.deepEqual(
    b.observations.map((r) => r.value),
    [12, 0, null, null, null],
  );
  assert.deepEqual(
    b.observations.map((r) => r.status),
    ["reported", "reported", "missing", "invalid", "invalid"],
  );
  assert.equal(b.observations[3].sourceDetails["Measles \ntotal"], "-1");
  assert.equal(b.observations[4].sourceDetails["Measles \nclinical"], "-1");
  assert.deepEqual(b.observations[0].period, whoMeaslesPeriod("2026", "08"));
  assert.equal(b.observations[0].provisional, true);
  assert.ok(
    b.observations[1].qualityFlags.includes(
      "literal_source_zero_formal_reporting_unknown",
    ),
  );
  assert.equal(b.datasets[0].localOnly, true);
  assert.equal(b.runs[0].status, "validated_local_candidate");
  assert.equal(whoMeaslesPeriod("2024", "02").end, "2024-02-29");
});

test("synthetic malformed workbook rows are rejected without normalizing bad counts", () => {
  for (const make of [
    () => fixture([row("USA", "2026", "08", "-1")]),
    () => fixture([row("USA", "2026", "08", "1.5")]),
    () => fixture([row("USA", "2026", "08", "5", "2", "1", "1")]),
    () => fixture([row("USA", "2026", "08", "5", null, "0", "5")]),
    () => fixture([row("USA", "2026", "13", "0")]),
    () => fixture([row("USA", "2027", "01", "0")]),
    () => fixture([row("XXX", "2026", "08", "0")]),
    () =>
      fixture([row("USA", "2026", "08", "1"), row("USA", "2026", "08", "1")]),
  ])
    assert.throws(() => adapt(make()));
  const wrongHeader = fixture([row("USA", "2026", "08", "1")]);
  wrongHeader.headers[9] = "Different metric";
  assert.throws(() => adapt(wrongHeader));
  const valid = fixture([row("USA", "2026", "08", "1")]);
  assert.throws(() =>
    adaptWhoMeasles(valid, { ...pinned, recordCount: 2 }, codes),
  );
  assert.throws(() =>
    adaptWhoMeasles(
      valid,
      {
        ...pinned,
        recordCount: 1,
        reuseReview: { status: "cleared_public_health_display" },
      },
      codes,
    ),
  );
});

test("local coverage preview selects one closed month and never fills missing countries from history", () => {
  const raw = fixture([
    row("USA", "2026", "08", "5"),
    row("CAN", "2026", "08", "0"),
    row("MEX", "2026", "08", "3"),
    row("USA", "2026", "09", "8"),
    row("USA", "2026", "12", "0"),
    row("CAN", "2026", "12", "0"),
    row("MEX", "2026", "12", "0"),
    row("CAN", "2025", "10", "7"),
  ]);
  const b = adapt(raw);
  const preview = selectWhoMeaslesPreview(b, pinned, codes);
  assert.equal(preview.mappedReportersInYear, 3);
  assert.equal(preview.selection.period.start, "2026-08-01");
  assert.equal(preview.selection.mappedZeros, 1);
  assert.equal(preview.selectedObservationIds.length, 3);
  assert.equal(preview.coverage[11].closed, false);
  assert.ok(
    preview.selectedObservationIds.every(
      (id) =>
        b.observations.find((r) => r.id === id).period.start === "2026-08-01",
    ),
  );
  const later = selectWhoMeaslesPreview(
    b,
    {
      ...pinned,
      previewPolicy: { ...pinned.previewPolicy, minimumMappedCoverage: 0.3 },
    },
    codes,
  );
  assert.equal(later.selection.period.start, "2026-09-01");
  assert.equal(later.selectedObservationIds.length, 1);
});
