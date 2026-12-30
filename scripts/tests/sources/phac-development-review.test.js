import test from "node:test";
import assert from "node:assert/strict";
import {
  parseDevelopmentReviewCommand,
  classifyDevelopmentReview,
} from "../../../database/phac-development-review.js";

const candidateId = "a".repeat(64);
const sourceDigest = "b".repeat(64);
const parent = "c".repeat(64);
const baselineDigest = "d".repeat(64);
const previous = "e".repeat(64);
const date = "2026-12-29";
const args = [
  "publish",
  "--approve-selected-noncommercial-release",
  candidateId,
  sourceDigest,
  parent,
  date,
];
const current = {
  status: "verified",
  snapshots: 110,
  releaseId: parent,
  candidateId: previous,
  baselineDigest,
  sourceDigest: "f".repeat(64),
  sourceUpdate: "2026-12-21 15:00:00",
  sourceDataAsOf: "2026-12-12",
};
const latest = {
  id: candidateId,
  source_digest: sourceDigest,
  baseline_digest: baselineDigest,
  source_update: "2026-12-22 15:00:00",
  data_as_of: "2026-12-19",
};

test("review command requires explicit approval bound to exact candidate, source, parent and date", () => {
  assert.deepEqual(parseDevelopmentReviewCommand(["plan"]), { task: "plan" });
  assert.deepEqual(parseDevelopmentReviewCommand(["promotion-plan"]), {
    task: "promotion-plan",
  });
  assert.deepEqual(parseDevelopmentReviewCommand(args), {
    task: "publish",
    expectedReleaseId: parent,
    review: {
      decision: "approve_selected_noncommercial_release",
      scope: "phac-regional-ytd-aggregates-only",
      candidateId,
      sourceDigest,
      reviewedOn: date,
    },
  });
  for (const bad of [
    [],
    ["publish"],
    ["plan", "publish"],
    args.slice(0, -1),
    args.map((value, i) => (i === 1 ? "--force" : value)),
    args.map((value, i) => (i === 2 ? "latest" : value)),
    args.map((value, i) => (i === 3 ? "malformed" : value)),
    args.map((value, i) => (i === 4 ? "latest" : value)),
    args.map((value, i) => (i === 5 ? "2026-02-30" : value)),
    [...args, "--production"],
  ])
    assert.throws(
      () => parseDevelopmentReviewCommand(bad),
      /Explicit candidate/,
    );
});

test("read-only plan reports already selected source without publication", () => {
  const plan = classifyDevelopmentReview(current, {
    id: current.candidateId,
    source_digest: current.sourceDigest,
    baseline_digest: baselineDigest,
    source_update: current.sourceUpdate,
    data_as_of: current.sourceDataAsOf,
  });
  assert.equal(plan.status, "unchanged");
  assert.equal(plan.expectedReleaseId, parent);
  assert.equal(plan.candidateId, previous);
  assert.equal(plan.publicPublicationPerformed, false);
});

test("a new accepted candidate requires explicit review, including same-cutoff revisions", () => {
  for (const cutoff of [latest.data_as_of, current.sourceDataAsOf]) {
    const plan = classifyDevelopmentReview(current, {
      ...latest,
      data_as_of: cutoff,
    });
    assert.equal(plan.status, "review_required");
    assert.equal(plan.candidateId, candidateId);
    assert.equal(plan.sourceDigest, sourceDigest);
    assert.equal(plan.expectedReleaseId, parent);
    assert.equal(plan.publicPublicationPerformed, false);
    assert.equal(plan.snapshots, 110);
  }
});

test("planning rejects mismatched baseline, regressive period, same-marker and conflicting identities", () => {
  for (const row of [
    null,
    { ...latest, baseline_digest: parent },
    { ...latest, data_as_of: "2026-12-05" },
    { ...latest, source_update: current.sourceUpdate },
    { ...latest, source_digest: current.sourceDigest },
    { ...latest, id: current.candidateId },
    { ...latest, id: "latest" },
    { ...latest, source_update: "2026-12-99 15:00:00" },
    { ...latest, data_as_of: "2026-12-99" },
  ])
    assert.throws(() => classifyDevelopmentReview(current, row));
  assert.throws(() =>
    classifyDevelopmentReview({ ...current, snapshots: 109 }, latest),
  );
});
