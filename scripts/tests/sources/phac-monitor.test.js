import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  failureReport,
  markerReport,
  writeMarkerSummary,
  writeIngestionSummary,
} from "../../verification/phac-monitor.js";

const marker = {
  status: "marker_matches_published",
  checkedAt: "2026-12-29T15:17:00.000Z",
  sourceUpdate: "2026-12-21 15:00:00",
  publishedSourceUpdate: "2026-12-21 15:00:00",
  datasetValidated: false,
  publicationPerformed: false,
};
test("eight calendar days allows a reporting grace day and never implies publication", () => {
  const report = markerReport(marker, "2026-12-12");
  assert.equal(report.severity, "notice");
  assert.equal(report.sourceAgeDays, 8);
  assert.equal(report.sourceDataAsOf, null);
  assert.equal(report.publishedAt, null);
  assert.equal(report.publishedCutoff, "2026-12-12");
});
test("older than eight days signals a possible delay", () => {
  const report = markerReport(
    { ...marker, checkedAt: "2026-12-30T00:00:00Z" },
    "2026-12-12",
  );
  assert.equal(report.delayed, true);
  assert.equal(report.severity, "warning");
});
test("a newer marker requests local review and a regression fails", () => {
  const newer = markerReport(
    {
      ...marker,
      status: "marker_newer_than_published",
      sourceUpdate: "2026-12-28 15:00:00",
    },
    "2026-12-12",
  );
  assert.equal(newer.severity, "warning");
  assert.equal(newer.datasetValidated, false);
  assert.equal(
    markerReport(
      {
        ...marker,
        status: "marker_older_than_published",
        sourceUpdate: "2026-12-14 15:00:00",
      },
      "2026-12-12",
    ).severity,
    "error",
  );
});
test("failure categories omit request details, credentials and raw values", () => {
  for (const [message, status] of [
    ["HTTP 429", "access_restricted"],
    ["network, timeout", "unavailable"],
    ["Invalid CSV", "invalid"],
    ["Published database baseline differs", "rejected"],
    ["lock exists", "busy"],
    ["driver failure", "operation_failed"],
  ]) {
    const report = failureReport(
      "retrieve",
      new Error(message + " postgres://secret raw-record"),
    );
    assert.equal(report.status, status);
    assert.equal(report.severity, "error");
    assert.doesNotMatch(JSON.stringify(report), /secret|raw-record/);
  }
});
test("summary separates the pinned cutoff from unknown live observation freshness", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "phac-summary-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "summary.md");
  await writeMarkerSummary(markerReport(marker, "2026-12-12"), file);
  await writeMarkerSummary(
    failureReport("marker", new Error("HTTP 403 secret")),
    file,
  );
  const text = await readFile(file, "utf8");
  assert.match(text, /Published YTD cutoff.*2026-12-12/);
  assert.match(text, /access_restricted/);
  assert.match(text, /cutoff is unverified/);
  assert.doesNotMatch(text, /secret/);
});

test("only safe request diagnostics reach the failure summary", () => {
  for (const [detail, expected] of [
    ["HTTP 503", "HTTP 503"],
    [
      "network, timeout or interrupted response (UND_ERR_CONNECT_TIMEOUT)",
      "UND_ERR_CONNECT_TIMEOUT",
    ],
    ["network, timeout or interrupted response (ENOTFOUND)", "ENOTFOUND"],
    ["network, timeout or interrupted response (SECRET)", null],
  ]) {
    const report = failureReport(
      "marker",
      new Error("updateDate.csv: " + detail),
    );
    assert.equal(report.diagnostic, expected);
    assert.doesNotMatch(JSON.stringify(report), /SECRET/);
  }
});

test("private ingestion summary excludes source rows and distinguishes private acceptance from publication", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "phac-ingestion-summary-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "summary.md");
  await writeIngestionSummary(
    {
      status: "accepted_private",
      id: "a".repeat(64),
      inserted: 13,
      snapshots: 110,
      rawFiles: "PRIVATE-ROWS",
    },
    {
      sourceUpdate: "2026-12-21 15:00:00",
      retrievedAt: "2026-12-29T15:17:00.000Z",
      sourceDataAsOf: "2026-12-12",
      contentDigest: "b".repeat(64),
      raw: "PRIVATE-ROWS",
    },
    file,
  );
  const text = await readFile(file, "utf8");
  assert.match(text, /accepted_private/);
  assert.match(text, /Public publication performed \| false/);
  assert.match(text, /Inserted observation revisions \| 13/);
  assert.match(text, /Marker age in calendar days \| 8/);
  assert.match(text, /Possible reporting delay \| false/);
  assert.doesNotMatch(text, /PRIVATE-ROWS/);
});

test("fresh hosted replay retains the reporting-delay warning without extra requests", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "phac-ingestion-delay-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "summary.md");
  await writeIngestionSummary(
    {
      status: "unchanged",
      id: "a".repeat(64),
      inserted: 0,
      snapshots: 110,
    },
    {
      sourceUpdate: "2026-12-21 15:00:00",
      retrievedAt: "2027-01-05T15:17:00.000Z",
      sourceDataAsOf: "2026-12-12",
      contentDigest: "b".repeat(64),
    },
    file,
  );
  const text = await readFile(file, "utf8");
  assert.match(text, /Marker age in calendar days \| 15/);
  assert.match(text, /Possible reporting delay \| true/);
  assert.match(text, /The marker is more than eight calendar days old/);
  assert.match(text, /Inserted observation revisions \| 0/);
  assert.match(text, /Public publication performed \| false/);
});
