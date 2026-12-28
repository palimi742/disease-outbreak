import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { preparePhac } from "../../prepare/prepare-phac.js";
import {
  observationForArea,
  areaColor,
  positivityColor,
  areaDescription,
} from "../../../src/lib/influenza.js";
const snapshot = JSON.parse(
  await readFile(
    new URL(
      "../../../data/raw/phac/fluwatch/provincial-table-2026-12-15.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const geometry = JSON.parse(
  await readFile(
    new URL(
      "../../../src/data/geography/north-america-regions.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

test("PHAC snapshot reconciles and maps all 13 provinces over 14 weeks", () => {
  const data = preparePhac(snapshot);
  assert.equal(data.observations.length, 182);
  assert.equal(data.periods.length, 14);
  const ids = new Set(
    geometry.objects.regions.geometries
      .filter((a) => a.properties.adm0_a3 === "CAN")
      .map((a) => a.id),
  );
  assert.equal(ids.size, 13);
  assert.ok(
    data.observations.every((r) => ids.has(r.areaId) && r.status === "valid"),
  );
  const ontario = data.observations.find(
    (r) => r.areaId === "CA-ON" && r.periodEnd === "2026-12-05",
  );
  assert.equal(ontario.positivity, 12.72);
  assert.equal(ontario.tested, 11716);
  assert.equal(ontario.detections, 1490);
  assert.equal(ontario.periodStart, "2026-11-29");
});
test("Canadian regional lookup prefers province, with labeled national fallback", () => {
  const data = preparePhac(snapshot);
  const row = data.observations.find(
    (r) => r.areaId === "CA-ON" && r.periodEnd === "2026-12-05",
  );
  const area = { id: "CA-ON", properties: { name: "Ontario", adm0_a3: "CAN" } };
  const national = new Map([["CAN", { status: "valid", positivity: 10 }]]);
  const regional = new Map([["CA-ON", row]]);
  assert.equal(
    observationForArea(area, national, regional, new Set(["CAN"])),
    row,
  );
  assert.equal(
    areaColor(area, national, regional, new Set(["CAN"])),
    positivityColor(12.72),
  );
  assert.match(
    areaDescription(area, national, true, regional, new Set(["CAN"])),
    /PHAC FluWatch\+.*2026-11-29.*2026-12-05/,
  );
  assert.equal(
    observationForArea(area, national, regional, new Set(["USA"])),
    national.get("CAN"),
  );
  assert.equal(
    observationForArea(area, national, new Map(), new Set(["CAN"])),
    national.get("CAN"),
  );
});
test("duplicate and incomplete provincial extracts fail rather than lose geography", () => {
  assert.throws(
    () =>
      preparePhac({ ...snapshot, rows: [...snapshot.rows, snapshot.rows[0]] }),
    /Duplicate/,
  );
  assert.throws(
    () => preparePhac({ ...snapshot, rows: snapshot.rows.slice(1) }),
    /Expected 13/,
  );
  const altered = structuredClone(snapshot);
  altered.rows[0].tests++;
  assert.throws(() => preparePhac(altered), /reconcile/);
});
test("missing, zero-tested, and true zero detections stay distinct", () => {
  const check = (tests, detections) => {
    const copy = structuredClone(snapshot);
    copy.rows = copy.rows.filter((r) => r.jurisdiction !== "Canada");
    copy.rows[0].tests = tests;
    copy.rows[0].detections = detections;
    return preparePhac(copy).observations.find(
      (r) =>
        r.areaName === copy.rows[0].jurisdiction &&
        r.periodEnd === copy.rows[0].periodEnd,
    );
  };
  assert.equal(check(null, 0).positivity, null);
  assert.equal(check(0, 0).status, "zero_tested");
  assert.equal(check(100, 0).positivity, 0);
  assert.equal(check(10, 11).status, "invalid_counts");
  assert.throws(() => check(-1, 0), /Invalid PHAC count/);
});
