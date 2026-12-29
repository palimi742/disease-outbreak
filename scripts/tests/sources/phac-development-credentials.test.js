import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import {
  validateDirectDevelopmentUrl,
  developmentOwnerUrl,
  developmentIngestionUrl,
} from "../../../database/phac-development-target.js";
import {
  temporaryPhacPassword,
  verifyNeonDevelopmentEndpoint,
  resetPhacPassword,
} from "../../../database/phac-development-credentials.js";

const base =
  "postgres://phac_ingestion_writer:synthetic@ep-test.example.neon.tech/neondb";

const testDigest = createHash("sha256")
  .update("ep-test.example.neon.tech")
  .digest("hex");

test("only the pinned direct development writer connection is accepted", () => {
  assert.equal(
    validateDirectDevelopmentUrl(
      base,
      "phac_ingestion_writer",
      testDigest,
    ).searchParams.get("sslmode"),
    "verify-full",
  );
  for (const bad of [
    base.replace("phac_ingestion_writer", "neondb_owner"),
    base.replace("/neondb", "/other"),
    base.replace("ep-test", "ep-other"),
    base.replace("ep-test.", "ep-test-pooler."),
    base.replace(":synthetic", ""),
    base + "?options=-csearch_path=public",
    base + "#fragment",
    base.replace("/neondb", ":9999/neondb"),
  ])
    assert.throws(() =>
      validateDirectDevelopmentUrl(bad, "phac_ingestion_writer", testDigest),
    );
  assert.throws(() => developmentOwnerUrl(base));
  assert.throws(() => developmentIngestionUrl(base));
});

test("temporary SQL password is random and uses a safe literal alphabet", () => {
  const password = temporaryPhacPassword();
  assert.match(password, /^[a-f0-9]{64}Aa9!$/);
  assert.notEqual(password, temporaryPhacPassword());
});

test("Neon management branch must match the pinned direct endpoint", () => {
  const endpoint = {
    branch_id: "br-development",
    host: "ep-test.example.neon.tech",
    type: "read_write",
  };
  verifyNeonDevelopmentEndpoint(
    { endpoints: [endpoint] },
    endpoint.branch_id,
    endpoint.host,
  );
  for (const wrong of [
    { ...endpoint, branch_id: "br-production" },
    { ...endpoint, host: "ep-production.example.neon.tech" },
    { ...endpoint, type: "read_only" },
  ])
    assert.throws(() =>
      verifyNeonDevelopmentEndpoint(
        { endpoints: [wrong] },
        endpoint.branch_id,
        endpoint.host,
      ),
    );
  assert.throws(() =>
    verifyNeonDevelopmentEndpoint({}, endpoint.branch_id, endpoint.host),
  );
});

test("only a valid password reset response for the ingestion role is accepted", () => {
  const response = {
    name: "phac_ingestion_writer",
    password: "synthetic-strong-password",
  };
  assert.equal(resetPhacPassword(response), response.password);
  for (const wrong of [
    { ...response, name: "tracker_api" },
    { ...response, password: "short" },
    { ...response, password: "synthetic password with spaces" },
    {},
  ])
    assert.throws(() => resetPhacPassword(wrong));
});
