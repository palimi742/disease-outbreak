import test from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { buildReviewedPhacProjection } from "../../snapshots/build-reviewed-phac-projection.js";
import {
  buildSnapshots,
  buildUsRegionalSnapshots,
} from "../../snapshots/build-snapshots.js";
import {
  buildStagedPhacMeasles,
  payloadDigest,
} from "../../snapshots/build-staged-phac-measles.js";
import { candidateManifest } from "../../snapshots/read-validated-phac-measles.js";
import {
  setup,
  geometry,
  fixture,
  geo,
} from "../sources/staged-phac-fixture.js";

async function inputs(t) {
  const staging = await setup(t);
  const baseline = buildSnapshots();
  const usBaseline = buildUsRegionalSnapshots();
  const load = async () => {
    const input = { ...(await staging.load()), baseline, usBaseline, geometry };
    const candidate = buildStagedPhacMeasles(input);
    const candidateId = payloadDigest(
      candidateManifest(candidate, input.metadata, input.matchesPinnedRelease),
    );
    // Synthetic approval only. Tests do not authorize a real release.
    const review = {
      decision: "approve_selected_noncommercial_release",
      scope: "phac-regional-ytd-aggregates-only",
      candidateId,
      sourceDigest: input.metadata.contentDigest,
      reviewedOn: input.metadata.retrievedOn,
    };
    return { input, candidate, review };
  };
  return { ...staging, load };
}

test("reviewed projection publishes only selected Canadian YTD counts and provenance", async (t) => {
  const { load } = await inputs(t);
  const { input, candidate, review } = await load();
  const release = buildReviewedPhacProjection(input, review);
  assert.equal(Object.keys(release.files).length, 110);
  assert.deepEqual(
    Object.keys(release.files)
      .filter(
        (name) =>
          payloadDigest(release.files[name]) !==
          payloadDigest(input.baseline.files[name]),
      )
      .sort(),
    ["measles-details.json", "measles.json"],
  );
  const map = release.files["measles.json"];
  const details = release.files["measles-details.json"];
  assert.equal(map.localOnly, false);
  assert.equal(details.localOnly, false);
  assert.equal(release.bundle.datasets[0].localOnly, false);
  assert.equal(candidate.bundle.datasets[0].localOnly, true);
  assert.deepEqual(
    map.observations,
    input.baseline.files["measles.json"].observations,
  );
  assert.deepEqual(
    map.regionalObservations.filter(([, row]) => row.countryCode === "USA"),
    input.baseline.files["measles.json"].regionalObservations.filter(
      ([, row]) => row.countryCode === "USA",
    ),
  );
  const rows = release.bundle.observations;
  assert.equal(rows.length, 13);
  assert.equal(rows.filter((row) => row.value === 0).length, 12);
  assert.equal(
    rows.reduce((sum, row) => sum + row.value, 0),
    3,
  );
  assert.deepEqual(release.bundle.series, candidate.bundle.series);
  assert.deepEqual(
    rows.map((row) => row.period),
    candidate.bundle.observations.map((row) => row.period),
  );
  for (const row of rows) {
    assert.equal(row.value, Number(row.sourceDetails.num_cases));
    assert.deepEqual(Object.keys(row.sourceDetails).sort(), [
      "num_cases",
      "pruid",
      "pt_name",
    ]);
    assert.equal(row.provenance.ingestionRunId, release.bundle.runs[0].id);
  }
  assert.match(release.bundle.runs[0].artifactReference, /^https:\/\//);
  assert.equal(
    release.bundle.runs[0].artifactSetDigest,
    input.metadata.contentDigest,
  );
  assert.equal(release.manifest.candidateId, review.candidateId);
  assert.equal(release.id, payloadDigest(release.manifest));
  assert.equal(release.manifest.bundleDigest, payloadDigest(release.bundle));
  for (const [name, hash] of Object.entries(release.manifest.resourceDigests))
    assert.equal(hash, payloadDigest(release.files[name]));
  assert.equal(
    JSON.stringify(release.bundle).includes("downloads/staged"),
    false,
  );
  assert.equal(Object.hasOwn(release, "raw"), false);
});

test("projection requires exact candidate, scope, source digest and dated review", async (t) => {
  const { load } = await inputs(t);
  const { input, review } = await load();
  for (const invalid of [
    undefined,
    { ...review, decision: "pending" },
    { ...review, scope: "all" },
    { ...review, candidateId: "0".repeat(64) },
    { ...review, sourceDigest: "0".repeat(64) },
    { ...review, reviewedOn: "2026-02-30" },
  ]) {
    assert.throws(
      () => buildReviewedPhacProjection(input, invalid),
      /explicit matching candidate review required/,
    );
  }
  assert.throws(
    () =>
      buildReviewedPhacProjection(
        { ...input, matchesPinnedRelease: true },
        review,
      ),
    /pinned release already published/,
  );
});

test("projection rejects altered source bytes or reporting metadata", async (t) => {
  const { load } = await inputs(t);
  const { input, review } = await load();
  assert.throws(
    () =>
      buildReviewedPhacProjection(
        { ...input, files: { ...input.files, [geo]: Buffer.from("tampered") } },
        review,
      ),
    /source artifact mismatch/,
  );
  assert.throws(
    () =>
      buildReviewedPhacProjection(
        { ...input, metadata: { ...input.metadata, reportWeek: 51 } },
        review,
      ),
    /source metadata mismatch/,
  );
});

test("identical replay is deterministic; a correction requires separate review and keeps period identity", async (t) => {
  const { load, retrieve } = await inputs(t);
  const first = await load();
  const release = buildReviewedPhacProjection(first.input, first.review);
  await retrieve();
  const replay = await load();
  assert.deepEqual(
    buildReviewedPhacProjection(replay.input, first.review),
    release,
  );
  await retrieve(fixture({ cases: 2, update: "2026-12-23 15:00:00" }));
  const next = await load();
  assert.throws(
    () => buildReviewedPhacProjection(next.input, first.review),
    /explicit matching candidate review required/,
  );
  const corrected = buildReviewedPhacProjection(next.input, next.review);
  assert.notEqual(corrected.id, release.id);
  assert.notEqual(corrected.bundle.runs[0].id, release.bundle.runs[0].id);
  assert.deepEqual(corrected.bundle.series, release.bundle.series);
  assert.deepEqual(
    corrected.bundle.observations.map((row) => row.period),
    release.bundle.observations.map((row) => row.period),
  );
  assert.equal(
    corrected.bundle.observations.reduce((sum, row) => sum + row.value, 0),
    2,
  );
});
