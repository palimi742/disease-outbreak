import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { latestReliablePeriod } from "../../../src/lib/latestData.js";
import { hasPositivity } from "../../../src/lib/influenza.js";

test("latest suitable week favors recent broad coverage over newest sparse data", () => {
  const rows = [];
  for (const [date, count] of [
    ["2026-11-16", 10],
    ["2026-11-23", 9],
    ["2026-11-30", 8],
    ["2026-12-07", 1],
  ])
    for (let n = 0; n < count; n++)
      rows.push({
        weekStart: date,
        countryCode: String(n),
        status: "valid",
        positivity: 0,
      });
  // Duplicate source rows must not inflate geographic coverage.
  rows.push(...rows.filter((row) => row.weekStart === "2026-12-07"));
  assert.equal(
    latestReliablePeriod(rows, "weekStart", hasPositivity),
    "2026-11-23",
  );
  assert.equal(latestReliablePeriod([], "weekStart", hasPositivity), null);
});

test("automatic source weeks come from usable observations in real snapshots", async () => {
  for (const [name, key, expected] of [
    ["influenza", "weekStart", "2026-11-16"],
    ["cdc-influenza", "periodEnd", "2026-11-28"],
    ["phac-influenza", "periodEnd", "2026-12-05"],
  ]) {
    const data = JSON.parse(
      await readFile(
        new URL(`../../../src/data/surveillance/${name}.json`, import.meta.url),
        "utf8",
      ),
    );
    assert.equal(
      latestReliablePeriod(data.observations, key, hasPositivity),
      expected,
    );
  }
});
