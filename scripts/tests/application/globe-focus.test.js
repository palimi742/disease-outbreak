import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { feature } from "topojson-client";
import { geoOrthographic, geoPath } from "d3";
import { focusForArea } from "../../../src/lib/globeFocus.js";
const topology = JSON.parse(
  await readFile(
    new URL(
      "../../../src/data/geography/north-america-regions.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const areas = feature(topology, topology.objects.regions).features;

test("focus centers real states/provinces and fits their outlines within the globe", () => {
  for (const id of ["US-TX", "US-RI", "CA-ON", "CA-NU"]) {
    const area = areas.find((a) => a.id === id);
    const focus = focusForArea(area);
    assert.ok(focus.scale >= 390 && focus.scale <= 5000);
    const p = geoOrthographic()
      .rotate(focus.rotation)
      .scale(focus.scale)
      .translate([425, 425]);
    const [[x0, y0], [x1, y1]] = geoPath(p).bounds(area);
    assert.ok(x1 - x0 <= 511 && y1 - y0 <= 511, id);
    assert.ok(x0 >= 0 && x1 <= 850 && y0 >= 0 && y1 <= 850, id);
  }
});
