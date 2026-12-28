import test from "node:test";
import assert from "node:assert/strict";
import { hasClassifiedShare } from "../../../src/lib/mexicoInfluenza.js";

test("Mexico classified-case share distinguishes reported zero from unavailable data", () => {
  assert.equal(hasClassifiedShare({ status: "valid", value: 0 }), true);
  assert.equal(hasClassifiedShare({ status: "valid", value: 50 }), true);
  assert.equal(hasClassifiedShare({ status: "missing", value: 0 }), false);
  assert.equal(hasClassifiedShare({ status: "valid", value: null }), false);
  assert.equal(hasClassifiedShare(undefined), false);
});
