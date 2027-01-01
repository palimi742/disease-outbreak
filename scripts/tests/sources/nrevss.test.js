import test from "node:test";
import assert from "node:assert/strict";
import { nrevssRegions } from "../../prepare/world-reports.js";

test("Regional NREVSS selection keeps explicit zero and excludes individual subtypes", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    Level: "Region " + (i + 1),
    State: "",
    Pathogen: "HCOV",
    Subtype: "Combined Type",
    Tests: "20",
    Detections: String(i),
  }));
  const result = nrevssRegions(
    [...rows, { ...rows[0], Subtype: "229E" }],
    "HCOV",
    45,
  );
  assert.equal(result["US-HHS-1"], 0);
  assert.equal(result["US-HHS-10"], 9);
  assert.throws(() => nrevssRegions(rows.slice(1), "HCOV", 45));
  assert.throws(() => nrevssRegions([rows[1], ...rows.slice(1)], "HCOV", 46));
  assert.throws(() => nrevssRegions(rows, "HCOV", 44));
  for (const Detections of ["", ".", "-1", "1.2", "21"]) {
    assert.throws(() =>
      nrevssRegions(
        [{ ...rows[0], Detections }, ...rows.slice(1)],
        "HCOV",
        45 + Number(Detections),
      ),
    );
  }
});
