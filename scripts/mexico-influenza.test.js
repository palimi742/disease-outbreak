import test from "node:test";
import assert from "node:assert/strict";
import {
  mexicoAreaColor,
  mexicoAreaDescription,
  mexicoColor,
} from "../src/lib/mexicoInfluenza.js";
import { NO_DATA_COLOR } from "../src/lib/influenza.js";
const area = { id: "MX-SON", properties: { name: "Sonora", adm0_a3: "MEX" } };
const row = {
  status: "valid",
  value: 0,
  confirmed: 0,
  classified: 10,
  patientSetting: "outpatient",
  periodStart: "2026-11-29",
  periodEnd: "2026-12-05",
};
test("Mexican metric colors zero but never substitutes positivity outside scope", () => {
  assert.equal(
    mexicoAreaColor(area, new Map([[area.id, row]])),
    mexicoColor(0),
  );
  assert.equal(mexicoAreaColor(area, new Map()), NO_DATA_COLOR);
  assert.equal(
    mexicoAreaColor(
      { ...area, properties: { adm0_a3: "USA" } },
      new Map([[area.id, row]]),
    ),
    NO_DATA_COLOR,
  );
});
test("Mexican tooltip identifies metric, setting, source, and onset period", () => {
  const description = mexicoAreaDescription(
    area,
    new Map([[area.id, row]]),
    "2026-12-14",
  );
  for (const value of [
    "classified USMER cases",
    "Outpatients",
    "2026-11-29",
    "2026-12-05",
    "2026-12-14",
    "Not specimen test positivity",
  ])
    assert.ok(description.includes(value));
});
