import test from "node:test";
import assert from "node:assert/strict";
import { digest, resourceDigests } from "../../../database/import.js";
import { classifyDevelopmentReview } from "../../../database/phac-development-review.js";
import { buildPhacPromotionPlan } from "../../../database/phac-promotion-plan.js";
import {
  buildSnapshots,
  buildUsRegionalSnapshots,
} from "../../snapshots/build-snapshots.js";
import { buildStagedPhacMeasles } from "../../snapshots/build-staged-phac-measles.js";
import { buildReviewedPhacProjection } from "../../snapshots/build-reviewed-phac-projection.js";
import { candidateManifest } from "../../snapshots/read-validated-phac-measles.js";
import { setup, geometry } from "../sources/staged-phac-fixture.js";

const context = {
  baseline: buildSnapshots(),
  usBaseline: buildUsRegionalSnapshots(),
  geometry,
};
const anchor = digest(resourceDigests(context.baseline.files));
const current = {
  status: "verified",
  snapshots: 110,
  releaseId: anchor,
  candidateId: anchor,
  baselineDigest: anchor,
  sourceDigest: "a".repeat(64),
  sourceUpdate: "2026-12-21 15:00:00",
  sourceDataAsOf: "2026-12-12",
};
const pinned = {
  id: anchor,
  source_digest: current.sourceDigest,
  baseline_digest: anchor,
  source_update: current.sourceUpdate,
  data_as_of: current.sourceDataAsOf,
};
async function reviewed(t) {
  const staging = await setup(t);
  const input = { ...context, ...(await staging.load()) };
  const candidate = buildStagedPhacMeasles(input);
  const candidateId = digest(
    candidateManifest(candidate, input.metadata, false),
  );
  const release = buildReviewedPhacProjection(input, {
    decision: "approve_selected_noncommercial_release",
    scope: "phac-regional-ytd-aggregates-only",
    candidateId,
    sourceDigest: input.metadata.contentDigest,
    reviewedOn: input.metadata.retrievedOn,
  });
  const m = release.manifest;
  const selected = {
    id: release.id,
    candidate_id: candidateId,
    source_digest: m.sourceDigest,
    source_update: m.sourceUpdate,
    data_as_of: m.sourceDataAsOf,
    baseline_digest: anchor,
    parent_id: anchor,
    resource_digests: m.resourceDigests,
    manifest: m,
    bundle: release.bundle,
    measles_map: release.files["measles.json"],
    measles_details: release.files["measles-details.json"],
  };
  const plan = classifyDevelopmentReview(
    {
      ...current,
      releaseId: selected.id,
      candidateId,
      sourceDigest: m.sourceDigest,
      sourceUpdate: m.sourceUpdate,
      sourceDataAsOf: m.sourceDataAsOf,
    },
    {
      id: candidateId,
      source_digest: m.sourceDigest,
      source_update: m.sourceUpdate,
      data_as_of: m.sourceDataAsOf,
      baseline_digest: anchor,
    },
  );
  return { selected, plan, release };
}

test("pinned selection is not a new release and never claims production parity", () => {
  const plan = classifyDevelopmentReview(current, pinned);
  const result = buildPhacPromotionPlan(plan, context);
  assert.equal(result.status, "no_new_release");
  assert.equal(result.snapshots, 110);
  assert.equal(result.expectedPublicBaselineDigest, anchor);
  assert.equal(result.productionBaselineVerified, false);
  assert.equal(result.publicPublicationPerformed, false);
  assert.equal(Object.hasOwn(result, "promotionDigest"), false);
});

test("new private candidate must first receive development review", () => {
  const plan = classifyDevelopmentReview(current, {
    ...pinned,
    id: "b".repeat(64),
    source_digest: "c".repeat(64),
    source_update: "2026-12-22 15:00:00",
    data_as_of: "2026-12-19",
  });
  const result = buildPhacPromotionPlan(plan, context);
  assert.equal(result.status, "awaiting_development_review");
  assert.equal(result.publicPublicationPerformed, false);
  assert.equal(Object.hasOwn(result, "targetResourceDigest"), false);
});

test("reviewed synthetic release binds the exact bundle and two snapshot updates", async (t) => {
  const { plan, selected, release } = await reviewed(t);
  const result = buildPhacPromotionPlan(plan, context, selected);
  assert.equal(result.status, "promotion_review_required");
  assert.deepEqual(result.changedPaths, [
    "measles-details.json",
    "measles.json",
  ]);
  assert.equal(result.regionalObservations, 13);
  assert.equal(result.unchangedResources, 108);
  assert.equal(result.selectedReleaseId, release.id);
  assert.equal(
    result.targetResourceDigest,
    digest(resourceDigests(release.files)),
  );
  assert.equal(result.selectedBundleDigest, digest(release.bundle));
  const { status, promotionDigest, ...summary } = result;
  assert.equal(status, "promotion_review_required");
  assert.equal(promotionDigest, digest(summary));
  assert.deepEqual(buildPhacPromotionPlan(plan, context, selected), result);
  assert.equal(result.productionBaselineVerified, false);
  assert.equal(result.publicPublicationPerformed, false);
  assert.equal(Object.hasOwn(result, "bundle"), false);
});

test("stale baseline, changed identity and tampered pair fail closed", async (t) => {
  const { plan, selected } = await reviewed(t);
  assert.throws(
    () =>
      buildPhacPromotionPlan(
        { ...plan, baselineDigest: "f".repeat(64) },
        context,
        selected,
      ),
    /tracked baseline/,
  );
  assert.throws(
    () =>
      buildPhacPromotionPlan(plan, context, {
        ...selected,
        source_digest: "f".repeat(64),
      }),
    /ledger identity/,
  );
  assert.throws(
    () =>
      buildPhacPromotionPlan(plan, context, {
        ...selected,
        measles_map: { ...selected.measles_map, observations: [] },
      }),
    /snapshots differ/,
  );
  assert.throws(() => buildPhacPromotionPlan(plan, context), /ledger identity/);
});

test("rehashing an altered ledger cannot authorize unrelated changes or private row fields", async (t) => {
  const { plan, selected } = await reviewed(t);
  const rehash = (row) => {
    row.manifest.bundleDigest = digest(row.bundle);
    row.manifest.resourceDigests = row.resource_digests;
    row.id = digest(row.manifest);
    return () =>
      buildPhacPromotionPlan(
        { ...plan, expectedReleaseId: row.id },
        context,
        row,
      );
  };
  const unrelated = structuredClone(selected);
  unrelated.resource_digests["disease-catalog.json"] = "f".repeat(64);
  assert.throws(rehash(unrelated), /snapshots differ/);
  const extra = structuredClone(selected);
  extra.bundle.observations[0].sourceDetails.num_new_cases = "0";
  assert.throws(rehash(extra), /unexpected selected reporting period or row/);
});
