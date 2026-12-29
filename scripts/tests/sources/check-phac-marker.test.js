import assert from "node:assert/strict";
import test from "node:test";
import {
  checkPhacUpdateMarker,
  phacSourceBase,
} from "../../retrieve/phac-measles.js";

const pinnedSourceUpdate = "2026-12-21 15:00:00";
const now = () => new Date("2026-12-28T18:00:00.000Z");
const response = (body, options = {}) =>
  new Response(body, { headers: { "content-type": "text/csv" }, ...options });
const run = (fetcher, options = {}) =>
  checkPhacUpdateMarker({
    pinnedSourceUpdate,
    now,
    fetcher,
    sleep: async () => {},
    ...options,
  });

test("only requests the official timestamp and makes no full-dataset or publication claim", async () => {
  const calls = [];
  const result = await run(async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "manual");
    assert.equal(options.cache, "no-store");
    assert.ok(options.signal);
    return response(pinnedSourceUpdate);
  });
  assert.deepEqual(calls, [phacSourceBase + "updateDate.csv"]);
  assert.deepEqual(result, {
    scope: "publication_marker_only",
    checkedAt: now().toISOString(),
    sourceUpdate: pinnedSourceUpdate,
    publishedSourceUpdate: pinnedSourceUpdate,
    status: "marker_matches_published",
    datasetValidated: false,
    publicationPerformed: false,
  });
});

test("distinguishes a newer marker and a regression against the durable published marker", async () => {
  for (const [sourceUpdate, status] of [
    ["2026-12-28 15:00:00", "marker_newer_than_published"],
    ["2026-12-14 15:00:00", "marker_older_than_published"],
  ]) {
    const result = await run(async () => response(sourceUpdate));
    assert.equal(result.status, status);
    assert.equal(result.sourceUpdate, sourceUpdate);
    assert.equal(result.datasetValidated, false);
    assert.equal(result.publishedSourceUpdate, pinnedSourceUpdate);
  }
});

test("rejects invalid pinned state before networking and rejects malformed or future markers", async () => {
  await assert.rejects(
    run(async () => assert.fail("unexpected request"), {
      pinnedSourceUpdate: "invalid",
    }),
    /Invalid PHAC update marker|Invalid pinned PHAC publication marker/,
  );
  for (const value of [
    "<html>access denied</html>",
    "2026-02-30 15:00:00",
    "2026-12-29 15:00:00",
    "x".repeat(1025),
  ]) {
    await assert.rejects(
      run(async () => response(value)),
      /invalid CSV content|Invalid PHAC update marker|future|size limit/,
    );
  }
});

test("does not follow redirects or retry rate limits and access denials", async () => {
  for (const status of [302, 403, 429]) {
    let calls = 0;
    await assert.rejects(
      run(async () => {
        calls++;
        return response(null, { status });
      }),
      new RegExp("HTTP " + status),
    );
    assert.equal(calls, 1);
  }
});

test("retries transient failure once, never other source files or an unbounded retry", async () => {
  let calls = 0;
  const result = await run(async (url) => {
    assert.equal(url, phacSourceBase + "updateDate.csv");
    calls++;
    return calls === 1
      ? response(null, { status: 503 })
      : response(pinnedSourceUpdate);
  });
  assert.equal(calls, 2);
  assert.equal(result.status, "marker_matches_published");
  calls = 0;
  await assert.rejects(
    run(async () => {
      calls++;
      return response(null, { status: 503 });
    }),
    /HTTP 503/,
  );
  assert.equal(calls, 2);
});
