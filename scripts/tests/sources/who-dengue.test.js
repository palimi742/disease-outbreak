import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import {
  adaptWhoDengue,
  latestWhoDengue,
  whoDenguePeriod,
} from "../../../src/lib/surveillance/whoDengue.js";
import { validateBundle } from "../../../src/lib/surveillance/contracts.js";
const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const metadata = read("data/raw/who/dengue/provenance.json");
const rawBytes = fs.readFileSync(
  new URL(`../../../${metadata.artifactReference}`, import.meta.url),
);
const raw = JSON.parse(rawBytes);
const bundle = adaptWhoDengue(raw, metadata);
const snapshot = read("src/data/surveillance/who-dengue.json");

test("official WHO snapshot preserves every source value, geography, period label and raw artifact", () => {
  assert.equal(
    createHash("sha256").update(rawBytes).digest("hex"),
    metadata.artifactHash,
  );
  assert.equal(bundle.observations.length, 5832);
  assert.equal(bundle.locations.length, 194);
  assert.deepEqual(validateBundle(bundle), []);
  assert.deepEqual(
    new Set(raw.value.map((row) => row.WHO_REGION)),
    new Set(["AFR", "AMR", "EMR", "EUR", "SEAR", "WPR"]),
  );
  bundle.observations.forEach((row, index) => {
    assert.equal(row.value, raw.value[index].CASES);
    assert.equal(row.period.start, raw.value[index].START_DATE);
    assert.equal(
      row.status,
      raw.value[index].CASES === null ? "missing" : "reported",
    );
    assert.deepEqual(row.sourceDetails, raw.value[index]);
    assert.equal(row.period.aggregation, "interval");
    assert.equal(row.period.dateBasis, "unspecified");
  });
});
test("WHO weekly and monthly serving views match latest closed intervals without blending providers", () => {
  const weekly = latestWhoDengue(bundle, "week", metadata.sourceDataAsOf);
  const monthly = latestWhoDengue(bundle, "month", metadata.sourceDataAsOf);
  assert.equal(weekly.length, 124);
  assert.equal(weekly.filter((r) => r.status === "reported").length, 74);
  assert.equal(monthly.length, 71);
  assert.equal(monthly.filter((r) => r.status === "reported").length, 71);
  assert.deepEqual(snapshot.observations, [...weekly, ...monthly]);
  assert.deepEqual(validateBundle(snapshot), []);
  assert.ok(
    snapshot.observations.every(
      (row) => row.period.end <= metadata.sourceDataAsOf,
    ),
  );
  assert.equal(monthly.find((r) => r.sourceDetails.ISO3 === "CHN").value, 431);
  assert.equal(
    monthly.find((r) => r.sourceDetails.ISO3 === "IND").value,
    33864,
  );
  const vietnam = weekly.find((r) => r.sourceDetails.ISO3 === "VNM");
  assert.equal(vietnam.value, 8898);
  assert.equal(vietnam.period.end, "2026-11-08");
  // Same reporting week can have a revised WHO value; the PAHO record remains separate.
  assert.equal(weekly.find((r) => r.sourceDetails.ISO3 === "BRA").value, 5642);
  assert.equal(
    read("data/raw/paho/dengue/country-table-ew44-2026.json").observations.find(
      (r) => r.countryCode === "BRA",
    ).weeklyCases,
    18756,
  );
});
test("newest missing observation is not replaced by an earlier positive, zero, or future report", () => {
  const example = (date, value, status = "reported") => ({
    ...bundle.observations[0],
    id: date,
    period: {
      ...bundle.observations[0].period,
      start: date,
      end: date,
      granularity: "week",
    },
    value,
    status,
  });
  const selected = latestWhoDengue(
    {
      ...bundle,
      observations: [
        example("2026-10-01", 5),
        example("2026-10-08", 0),
        example("2026-10-15", null, "missing"),
        example("2026-12-31", 100),
      ],
    },
    "week",
    "2026-11-23",
  );
  assert.equal(selected.length, 1);
  assert.equal(selected[0].value, null);
  assert.equal(selected[0].status, "missing");
});
test("source calendars remain distinct and month ends handle leap years", () => {
  assert.equal(
    whoDenguePeriod({
      START_DATE: "2026-11-01",
      YEAR: 2026,
      DATE_NUM: 44,
      DATE_TYPE: "epiweek",
    }).end,
    "2026-11-07",
  );
  assert.equal(
    whoDenguePeriod({
      START_DATE: "2026-10-26",
      YEAR: 2026,
      DATE_NUM: 44,
      DATE_TYPE: "isoweek",
    }).end,
    "2026-11-01",
  );
  assert.equal(
    whoDenguePeriod({
      START_DATE: "2024-02-01",
      YEAR: 2024,
      DATE_NUM: 2,
      DATE_TYPE: "month",
    }).end,
    "2024-02-29",
  );
  for (const row of [
    {
      START_DATE: "2026-11-01",
      YEAR: 2026,
      DATE_NUM: 44,
      DATE_TYPE: "isoweek",
    },
    { START_DATE: "2026-02-30", YEAR: 2026, DATE_NUM: 2, DATE_TYPE: "month" },
    { START_DATE: "2026-10-01", YEAR: 2026, DATE_NUM: 9, DATE_TYPE: "month" },
    { START_DATE: "2026-10-01", YEAR: 2026, DATE_NUM: 1, DATE_TYPE: "year" },
  ])
    assert.throws(() => whoDenguePeriod(row));
});
test("reject truncated exports, duplicate identities, wrong schema and impossible counts", () => {
  for (const mutate of [
    (r) => {
      r["@odata.nextLink"] = "next";
    },
    (r) => {
      r.value.pop();
    },
    (r) => {
      r.value[1] = r.value[0];
    },
    (r) => {
      r.value[0].CASES = -1;
    },
    (r) => {
      r.value[0].CASES = 1.5;
    },
    (r) => {
      r.value[0].CASES = "0";
    },
    (r) => {
      delete r.value[0].CASES;
    },
    (r) => {
      r.value[0].ISO3 = "";
    },
    (r) => {
      r.value[0].YEAR = 2025;
    },
  ]) {
    const candidate = structuredClone(raw);
    mutate(candidate);
    assert.throws(() => adaptWhoDengue(candidate, metadata));
  }
  assert.throws(() => adaptWhoDengue(raw, { ...metadata, accepted: false }));
});

test("worldwide serving combines periods and providers while preserving one original value per country", async () => {
  const { worldwideDengueRows } =
    await import("../../../src/lib/surveillance/dengueSelection.js");
  const { publishDengue } =
    await import("../../../src/lib/surveillance/dengueAdapter.js");
  const paho = publishDengue(
    read("data/raw/paho/dengue/country-table-ew44-2026.json"),
  );
  const world = worldwideDengueRows([snapshot, paho]);
  assert.equal(world.size, 194);
  assert.equal(
    [...world.values()].filter((row) => row.status === "reported").length,
    161,
  );
  assert.equal(world.get("BRA").value, 18756);
  assert.equal(world.get("BRA").source.publisher, "PAHO");
  assert.equal(world.get("IND").value, 33864);
  assert.equal(world.get("IND").source.publisher, "WHO");
  assert.equal(world.get("IND").period.granularity, "month");
  assert.equal(world.get("VNM").period.granularity, "week");
  assert.equal(world.get("VIR").value, 0);
  assert.equal(world.get("USA").value, null);
  assert.equal(
    world.get("MEX").fallbackReason,
    "latest_usable_reporting_stream",
  );
  const originals = new Map(
    [...snapshot.observations, ...paho.observations].map((row) => [
      row.id,
      row,
    ]),
  );
  for (const row of world.values()) {
    const original = originals.get(row.id);
    assert.equal(row.value, original.value);
    assert.deepEqual(row.period, original.period);
    assert.deepEqual(row.sourceDetails, original.sourceDetails);
    assert.equal(row.observedLocationId, `country:${row.countryCode}`);
  }
  assert.deepEqual(
    [...worldwideDengueRows([paho, snapshot])].sort(([a], [b]) =>
      a.localeCompare(b),
    ),
    [...worldwideDengueRows([snapshot, paho])].sort(([a], [b]) =>
      a.localeCompare(b),
    ),
  );
});
