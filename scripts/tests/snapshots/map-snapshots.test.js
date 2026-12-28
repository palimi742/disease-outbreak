import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { withSharedInfluenza } from "../../../src/lib/surveillance/influenzaAdapters.js";
import {
  nationalObservationsWithFallback,
  hasPositivity,
} from "../../../src/lib/influenza.js";
import { latestReliablePeriod } from "../../../src/lib/latestData.js";
import {
  worldwideDengueRows,
  regionalDengueRows,
} from "../../../src/lib/surveillance/dengueSelection.js";
import { publishDengue } from "../../../src/lib/surveillance/dengueAdapter.js";
import {
  influenzaMapData,
  dengueMapData,
} from "../../../src/lib/mapSnapshots.js";
const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const map = (name) => read(`src/data/maps/${name}.json`);
function compareLegacy(compact, details, original) {
  assert.equal(compact.size, original.size);
  for (const [id, row] of compact) {
    const source = original.get(id);
    for (const [key, value] of Object.entries(row)) {
      if (key === "detailId") continue;
      assert.deepEqual(
        value,
        key === "shared" ? { value: source.shared.value } : source[key],
      );
    }
    const detail = details[row.detailId];
    const { shared, ...fields } = source;
    assert.deepEqual(detail, {
      ...fields,
      shared: { value: shared.value, provenance: shared.provenance },
    });
  }
}
test("compact influenza preserves every selected value, reliable date, denominator detail and fallback", () => {
  const who = withSharedInfluenza(
    read("src/data/surveillance/influenza.json"),
    "who",
  );
  const cdc = withSharedInfluenza(
    read("src/data/surveillance/cdc-influenza.json"),
    "cdc",
  );
  const phac = withSharedInfluenza(
    read("src/data/surveillance/phac-influenza.json"),
    "phac",
  );
  const snapshot = map("influenza");
  const data = influenzaMapData(snapshot);
  assert.equal(
    snapshot.week,
    latestReliablePeriod(who.observations, "weekStart", hasPositivity),
  );
  assert.equal(
    snapshot.cdcWeek,
    latestReliablePeriod(cdc.observations, "periodEnd", hasPositivity),
  );
  assert.equal(
    snapshot.phacWeek,
    latestReliablePeriod(phac.observations, "periodEnd", hasPositivity),
  );
  compareLegacy(
    data.observations,
    map("influenza-details"),
    nationalObservationsWithFallback(who, snapshot.week, "SENTINEL"),
  );
  const regional = new Map(
    [
      ...cdc.observations.filter(
        (row) => row.periodEnd === snapshot.cdcWeek && row.areaId,
      ),
      ...phac.observations.filter(
        (row) => row.periodEnd === snapshot.phacWeek && row.areaId,
      ),
    ].map((row) => [row.areaId, row]),
  );
  compareLegacy(data.regionalObservations, map("influenza-details"), regional);
});
test("compact dengue preserves all current country/state rows, missing/zero, periods, provenance and source licenses", () => {
  const who = read("src/data/surveillance/who-dengue.json");
  const paho = publishDengue(
    read("data/raw/paho/dengue/country-table-ew44-2026.json"),
  );
  const bundles = read("src/data/surveillance/north-america-dengue.json");
  const full = new Map([
    ...worldwideDengueRows([who, paho, ...bundles], 2026),
    ...regionalDengueRows(bundles, 2026),
  ]);
  const snapshot = map("dengue"),
    details = map("dengue-details"),
    data = dengueMapData(snapshot);
  assert.equal(data.observations.size, full.size);
  assert.equal(data.coverage.reportedLocations, 162);
  assert.equal(data.observations.get("US-TX").value, 49);
  for (const [id, row] of data.observations) {
    const source = full.get(id);
    for (const key of [
      "period",
      "value",
      "status",
      "metricId",
      "fallbackReason",
      "observedLocationId",
      "observedLocationLevel",
    ])
      assert.deepEqual(row[key], source[key]);
    assert.deepEqual(details.observations[row.detailId], source);
    assert.equal(row.source.id, source.source.id);
    assert.equal(
      snapshot.sourceProfiles[row.source.id].retrievedOn,
      details.sourceProfiles[row.source.id].retrievedOn,
    );
  }
  assert.ok(details.sourceProfiles["paho-dengue"].adaptation.license);
  assert.equal(data.observations.get("CAN").status, "missing");
});
test("Mexico downloads are split by onset week with every setting and source count retained", () => {
  const original = withSharedInfluenza(
    read("src/data/surveillance/mexico-influenza.json"),
    "mexico",
  );
  const catalog = map("mexico-catalog");
  assert.deepEqual(catalog.periods, original.periods);
  assert.equal(catalog.defaultPeriodEnd, original.defaultPeriodEnd);
  let total = 0;
  for (const period of catalog.periods) {
    const rows = map(`mexico/${period.periodEnd}`),
      details = map(`mexico-details/${period.periodEnd}`);
    total += rows.length;
    compareLegacy(
      new Map(rows.map((row) => [`${row.patientSetting}:${row.areaId}`, row])),
      details,
      new Map(
        original.observations
          .filter((row) => row.periodEnd === period.periodEnd)
          .map((row) => [`${row.patientSetting}:${row.areaId}`, row]),
      ),
    );
    assert.ok(JSON.stringify(rows).length < 30000);
  }
  assert.equal(total, original.observations.length);
});
