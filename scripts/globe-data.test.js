import test from "node:test";
import assert from "node:assert/strict";
import {
  countryCodeFor,
  observationsFor,
  areaColor,
  NO_DATA_COLOR,
  positivityColor,
  areaDescription,
} from "../src/lib/influenza.js";

const area = { id: "840", properties: { name: "United States" } };
const row = {
  countryCode: "USA",
  weekStart: "2026-11-16",
  surveillanceSource: "SENTINEL",
  positivity: 0,
  status: "valid",
};

test("numeric country IDs and administrative regions join to the same nation", () => {
  assert.equal(countryCodeFor(area), "USA");
  assert.equal(
    countryCodeFor({ id: "US-TX", properties: { adm0_a3: "USA" } }),
    "USA",
  );
  assert.equal(countryCodeFor({ properties: { name: "Kosovo" } }), null);
});

test("filters to the chosen week and source without substituting sources", () => {
  const data = {
    observations: [
      row,
      { ...row, surveillanceSource: "NONSENTINEL", positivity: 80 },
    ],
  };
  assert.equal(
    observationsFor(data, row.weekStart, "SENTINEL").get("USA").positivity,
    0,
  );
  assert.equal(
    observationsFor(data, row.weekStart, "NONSENTINEL").get("USA").positivity,
    80,
  );
  assert.equal(observationsFor(data, "2026-11-23", "SENTINEL").size, 0);
});

test("zero receives a valid color while missing and invalid records stay gray", () => {
  assert.equal(areaColor(area, new Map([["USA", row]])), positivityColor(0));
  assert.notEqual(positivityColor(0), NO_DATA_COLOR);
  assert.equal(areaColor(area, new Map()), NO_DATA_COLOR);
  assert.equal(
    areaColor(area, new Map([["USA", { ...row, positivity: null }]])),
    NO_DATA_COLOR,
  );
  assert.equal(
    areaColor(area, new Map([["USA", { ...row, status: "missing_counts" }]])),
    NO_DATA_COLOR,
  );
});

test("regional descriptions label the national scope", () => {
  const texas = { id: "US-TX", properties: { name: "Texas", adm0_a3: "USA" } };
  assert.match(
    areaDescription(texas, new Map([["USA", row]]), true),
    /national value/,
  );
  assert.match(areaDescription(texas, new Map([["USA", row]]), true), /0.00%/);
});
