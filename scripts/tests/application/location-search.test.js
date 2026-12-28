import test from "node:test";
import assert from "node:assert/strict";
import { searchLocations } from "../../../src/lib/locationSearch.js";

const areas = [
  "Montenegro",
  "Montana",
  "Vermont",
  "Ontario",
  "West Virginia",
  "Virginia",
  "New Mexico",
  "Mexico",
  "Québec",
].map((name) => ({ properties: { name } }));
const names = (query, limit) =>
  searchLocations(areas, query, limit).map((area) => area.properties.name);

test("name prefixes outrank internal matches even when the input is limited", () => {
  assert.deepEqual(names("ont"), [
    "Ontario",
    "Montana",
    "Montenegro",
    "Vermont",
  ]);
  assert.deepEqual(names("ont", 1), ["Ontario"]);
  assert.deepEqual(names("ver"), ["Vermont"]);
});

test("exact names outrank prefixes and later word starts outrank internal matches", () => {
  assert.deepEqual(names("mexico"), ["Mexico", "New Mexico"]);
  assert.deepEqual(names("virgin"), ["Virginia", "West Virginia"]);
  assert.deepEqual(names("  QUEB  "), ["Québec"]);
  assert.deepEqual(names("tana"), ["Montana"]);
  assert.deepEqual(names(""), []);
  assert.deepEqual(names("not a location"), []);
});
