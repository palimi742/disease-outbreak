import test from "node:test";
import assert from "node:assert/strict";
import { prepareCdc, mmwrPeriod } from "../../prepare/prepare-cdc.js";
import { areaColor, areaDescription } from "../../../src/lib/influenza.js";
import { observationForArea } from "../../../src/lib/regionalInfluenza.js";
const geometry = {
  objects: {
    regions: {
      geometries: [
        { id: "US-TX", properties: { name: "Texas", adm0_a3: "USA" } },
        { id: "US-NY", properties: { name: "New York", adm0_a3: "USA" } },
      ],
    },
  },
};
const header =
  "REGION TYPE,REGION,YEAR,WEEK,TOTAL SPECIMENS,TOTAL A,TOTAL B,PERCENT POSITIVE";
const parse = (line) =>
  prepareCdc(`"Explanatory note"\n${header}\n${line}`, geometry)
    .observations[0];

test("converts MMWR week 48 to its real Sunday–Saturday interval", () => {
  assert.deepEqual(mmwrPeriod(2026, 48), {
    periodStart: "2026-11-29",
    periodEnd: "2026-12-05",
  });
  assert.deepEqual(mmwrPeriod(2026, 1), {
    periodStart: "2026-01-04",
    periodEnd: "2026-01-10",
  });
});
test("prepares Texas using CDC reported positivity and specimen counts", () => {
  const row = parse("States,Texas,2026,48,6885,1581,61,23.85");
  assert.equal(row.areaId, "US-TX");
  assert.equal(row.positivity, 23.85);
  assert.equal(row.detections, 1642);
  assert.equal(row.status, "valid");
});
test("does not turn unavailable or zero-test observations into zero positivity", () => {
  assert.equal(parse("States,Texas,2026,48,X,X,X,X").positivity, null);
  assert.equal(parse("States,Texas,2026,48,0,0,0,0").status, "zero_tested");
  assert.equal(parse("States,Texas,2026,48,100,0,0,0").positivity, 0);
  assert.equal(
    parse("States,Texas,2026,48,100,80,40,120").status,
    "invalid_counts",
  );
});
test("keeps New York partial coverage off the full-state shape", () => {
  const row = parse("States,New York,2026,48,100,10,0,10");
  assert.equal(row.status, "partial_geography");
  assert.equal(row.positivity, null);
});
test("regional mode prefers state values and labels national fallback", () => {
  const area = geometry.objects.regions.geometries[0];
  const national = new Map([["USA", { status: "valid", positivity: 10 }]]);
  const row = parse("States,Texas,2026,48,6885,1581,61,23.85");
  const regional = new Map([["US-TX", row]]);
  assert.equal(observationForArea(area, national, regional, true), row);
  assert.equal(
    observationForArea(area, national, new Map(), true),
    national.get("USA"),
  );
  assert.equal(
    observationForArea(area, national, regional, false).positivity,
    10,
  );
  assert.notEqual(
    areaColor(area, national, regional, true),
    areaColor(area, national),
  );
  assert.equal(
    areaColor(area, national, new Map(), true),
    areaColor(area, national),
  );
  assert.match(areaDescription(area, national, true, regional, true), /23.85%/);
});

test("unavailable state records fall back while absent national data remains gray", () => {
  const area = geometry.objects.regions.geometries[0];
  const regional = new Map([
    ["US-TX", { status: "unavailable", positivity: null }],
  ]);
  const national = new Map([
    [
      "USA",
      {
        status: "valid",
        positivity: 12,
        weekStart: "2026-11-16",
        surveillanceSource: "SENTINEL",
      },
    ],
  ]);
  assert.equal(
    observationForArea(area, national, regional, true),
    national.get("USA"),
  );
  assert.match(
    areaDescription(area, national, true, regional, true),
    /national fallback/,
  );
  assert.equal(observationForArea(area, new Map(), regional, true), undefined);
});
