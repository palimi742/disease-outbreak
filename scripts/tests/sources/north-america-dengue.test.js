import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { csvParse } from "d3";
import {
  cdcNationalDengue,
  cdcStateDengue,
  phacAnnualDengue,
  adaptNorthAmericaDengue,
} from "../../../src/lib/surveillance/northAmericaDengue.js";
import {
  worldwideDengueRows,
  regionalDengueRows,
} from "../../../src/lib/surveillance/dengueSelection.js";
import {
  dengueCardExplanation,
  dengueForArea,
  dengueFreshness,
  dengueAreaDescription,
} from "../../../src/lib/surveillance/dengueView.js";
const read = (p) =>
  fs.readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const json = (p) => JSON.parse(read(p));
const metadata = json("data/raw/cdc/dengue/provenance.json");
const rows = csvParse(read("data/raw/cdc/dengue/jurisdictions-2026-12-17.csv"));
const summary = csvParse(read("data/raw/cdc/dengue/summary-2026-12-17.csv"));
const html = read("data/raw/phac/dengue/report-2025-retrieved-2026-12-17.html");
const bundles = json("src/data/surveillance/north-america-dengue.json");
const geography = json("src/data/geography/north-america-regions.json");
const stateNames = Object.fromEntries(
  geography.objects.regions.geometries
    .filter((area) => area.properties.adm0_a3 === "USA")
    .map((area) => [area.id.replace("US-", ""), area.properties.name]),
);
test("official national snapshots retain artifact checksums and reproducible accepted contracts", () => {
  for (const provider of ["cdc", "phac"]) {
    const meta = json(`data/raw/${provider}/dengue/provenance.json`);
    for (const artifact of meta.artifacts)
      assert.equal(
        createHash("sha256").update(read(artifact.path)).digest("hex"),
        artifact.sha256,
      );
  }
  assert.deepEqual(
    adaptNorthAmericaDengue(
      cdcNationalDengue(rows, summary, metadata),
      bundles[0].metadata,
      cdcStateDengue(rows, summary, metadata, stateNames),
    ),
    bundles[0],
  );
  assert.deepEqual(
    adaptNorthAmericaDengue(phacAnnualDengue(html), bundles[1].metadata),
    bundles[1],
  );
});
test("CDC excludes territories and reconciles all travel strata without double counting", () => {
  const row = cdcNationalDengue(rows, summary, metadata);
  assert.equal(row.value, 1814);
  assert.deepEqual(row.breakdown, {
    locallyAcquired: 712,
    travelAssociated: 1102,
    statesAndDc: 1814,
    territories: 1464,
    allJurisdictions: 3278,
  });
  assert.equal(row.period.aggregation, "year_to_date");
  assert.equal(row.period.end, "2026-12-15");
  assert.throws(
    () => cdcNationalDengue([...rows, rows[0]], summary, metadata),
    /Duplicate/,
  );
  assert.throws(
    () => cdcNationalDengue(rows.slice(1), summary, metadata),
    /reconcile|mismatch/,
  );
  assert.throws(
    () =>
      cdcNationalDengue(
        [{ ...rows[0], Count: "" }, ...rows.slice(1)],
        summary,
        metadata,
      ),
    /count/,
  );
  assert.throws(
    () =>
      cdcNationalDengue(rows, summary, {
        ...metadata,
        sourceDataAsOf: "2026-12-16",
      }),
    /mismatch/,
  );
  assert.throws(
    () => cdcNationalDengue(rows, summary.slice(1), metadata),
    /Incomplete/,
  );
});
test("Canada annual pilot stays historical, travel related and limited to NML", () => {
  const row = phacAnnualDengue(html);
  assert.equal(row.value, 48);
  assert.equal(row.personsTested, 325);
  assert.equal(row.period.start, "2025-01-01");
  assert.equal(row.period.end, "2025-12-31");
  assert.equal(row.period.granularity, "year");
  assert.equal(row.metricId, "dengue_travel_laboratory_cases");
  assert.match(row.coverageNote, /NML only/);
  assert.throws(
    () =>
      phacAnnualDengue(
        html.replace(
          '<td class="text-right">48</td>',
          '<td class="text-right"></td>',
        ),
      ),
    /count/,
  );
});
test("national fallback preserves original WHO missing records and labels regional requests", () => {
  const who = json("src/data/surveillance/who-dengue.json");
  const before = JSON.stringify(who);
  const combined = worldwideDengueRows([who, ...bundles]);
  assert.equal(combined.get("USA").value, 1814);
  assert.equal(combined.get("CAN").value, 48);
  assert.equal(
    combined.get("CAN").fallbackReason,
    "latest_usable_reporting_stream",
  );
  assert.equal(JSON.stringify(who), before);
  const texas = { id: "US-TX", properties: { name: "Texas", adm0_a3: "USA" } };
  const withStates = new Map([...combined, ...regionalDengueRows(bundles)]);
  assert.match(
    dengueAreaDescription(texas, withStates),
    /year-to-date report.*2026-12-15/i,
  );
  assert.match(
    dengueCardExplanation(dengueForArea(texas, withStates), "", texas),
    /Texas residents/,
  );
  assert.match(
    dengueCardExplanation(combined.get("CAN"), ""),
    /Historical annual report: 2025/,
  );
});

test("CDC state crosswalk retains every explicit count and never substitutes the national total", () => {
  const states = cdcStateDengue(rows, summary, metadata, stateNames);
  assert.equal(states.length, 51);
  assert.equal(states.filter((row) => row.value !== null).length, 44);
  assert.equal(
    states.reduce((sum, row) => sum + (row.value ?? 0), 0),
    1814,
  );
  for (const state of states) {
    const original = rows.find(
      (row) =>
        row.Jurisdiction === state.areaId.slice(3) &&
        row["Travel status"] === "All",
    );
    assert.equal(state.value, original ? Number(original.Count) : null);
    assert.equal(state.locationName, stateNames[state.areaId.slice(3)]);
  }
  const texas = states.find((row) => row.areaId === "US-TX");
  assert.equal(texas.value, 49);
  assert.equal(texas.breakdown.travelAssociated, 49);
  assert.equal(texas.breakdown.locallyAcquired, null);
  assert.throws(
    () => cdcStateDengue(rows, summary, metadata, { TX: "Texas" }),
    /crosswalk/,
  );
  const national = worldwideDengueRows(bundles);
  const regions = regionalDengueRows(bundles);
  assert.equal(national.get("USA").value, 1814);
  assert.equal(national.size, 2);
  assert.equal(regions.size, 51);
  const all = new Map([...national, ...regions]);
  const area = { id: "US-TX", properties: { name: "Texas", adm0_a3: "USA" } };
  const selected = dengueForArea(area, all);
  assert.equal(selected.observedLocationLevel, "subnational");
  assert.equal(selected.observedLocationId, "US-TX");
  assert.equal(selected.value, 49);
  assert.doesNotMatch(
    dengueCardExplanation(selected, "", area),
    /national observation/i,
  );
  const absent = states.find((row) => row.value === null);
  assert.equal(
    dengueForArea({ id: absent.areaId, properties: { adm0_a3: "USA" } }, all)
      .status,
    "missing",
  );
  const explicitZero = rows.map((row) =>
    row.Jurisdiction === "TX" ? { ...row, Count: "0" } : row,
  );
  const zeroSummary = summary.map((row) =>
    ["All", "Travel associated"].includes(row["Travel status"])
      ? { ...row, "Reported cases": String(Number(row["Reported cases"]) - 49) }
      : row,
  );
  assert.equal(
    cdcStateDengue(explicitZero, zeroSummary, metadata, stateNames).find(
      (row) => row.areaId === "US-TX",
    ).value,
    0,
  );
  const fresh = dengueFreshness(selected, {
    [selected.source.id]: bundles[0].metadata,
  });
  assert.match(fresh, /Most recent usable data in the saved CDC snapshot/);
  assert.match(fresh, /2026-12-15/);
  assert.match(fresh, /Source checked 2026-12-17/);
});
