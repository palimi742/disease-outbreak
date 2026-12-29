import { createHash } from "node:crypto";
import {
  acceptBundle,
  canonical,
  observationIdentity,
} from "../../src/lib/surveillance/contracts.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";
import {
  filenames,
  phacSourceBase,
  phacArtifactDigest,
  inspectPhacFiles,
} from "../retrieve/phac-measles.js";
import {
  buildStagedPhacMeasles,
  payloadDigest,
} from "./build-staged-phac-measles.js";
import { composePhacMeasles } from "./build-phac-measles-candidate.js";
import { candidateManifest } from "./read-validated-phac-measles.js";

const same = (a, b) => canonical(a) === canonical(b);
const check = (condition, message) => {
  if (!condition)
    throw new Error("Invalid reviewed PHAC projection: " + message);
};
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const validDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const scope = "phac-regional-ytd-aggregates-only";

// Pure selected-release builder. The input must originate from the verified
// staged reader. The caller supplies the review record for the exact candidate.
// No file writes, database writes, or authorization inference occur here.
export function buildReviewedPhacProjection(input, review) {
  const {
    files,
    metadata,
    matchesPinnedRelease,
    baseline,
    usBaseline,
    geometry,
  } = input;
  check(matchesPinnedRelease === false, "pinned release already published");
  check(
    same(Object.keys(files).sort(), [...filenames].sort()) &&
      metadata.artifacts?.length === filenames.length,
    "incomplete source archive",
  );
  const artifacts = Object.fromEntries(
    filenames.map((name) => {
      const artifact = metadata.artifacts.find(
        (a) => a.url === phacSourceBase + name,
      );
      check(
        artifact &&
          files[name].length === artifact.bytes &&
          hash(files[name]) === artifact.sha256,
        "source artifact mismatch: " + name,
      );
      return [name, artifact];
    }),
  );
  check(
    phacArtifactDigest(artifacts) === metadata.contentDigest,
    "source digest mismatch",
  );
  const observed = inspectPhacFiles(files);
  check(
    observed.metadata.reportYear === metadata.year &&
      ["sourceUpdate", "reportWeek", "weekStart", "sourceDataAsOf"].every(
        (key) => observed.metadata[key] === metadata[key],
      ),
    "source metadata mismatch",
  );
  const candidate = buildStagedPhacMeasles({
    raw: observed.raw,
    metadata,
    baseline,
    usBaseline,
    geometry,
  });
  const candidateId = payloadDigest(
    candidateManifest(candidate, metadata, false),
  );
  check(
    review?.decision === "approve_selected_noncommercial_release" &&
      review.scope === scope &&
      review.candidateId === candidateId &&
      review.sourceDigest === metadata.contentDigest &&
      validDate(review.reviewedOn) &&
      review.reviewedOn >= metadata.retrievedOn,
    "explicit matching candidate review required",
  );

  const reuseReview = {
    status: "reviewed_noncommercial_release_preparation",
    reviewedOn: review.reviewedOn,
    candidateId,
    scope,
    basis:
      "Owner-reviewed selected provincial and territorial aggregate counts under the existing Canada.ca noncommercial reproduction review. No dataset-specific OGL declaration or separate written authorization claimed.",
    disclaimer:
      "Outbreak Tracker is independent and is not endorsed by the Public Health Agency of Canada or the Government of Canada.",
  };
  const original = candidate.bundle;
  const run = original.runs[0];
  const runId = run.id + ":selected-ytd:release-1";
  const bundle = acceptBundle({
    ...original,
    datasets: [
      {
        ...original.datasets[0],
        localOnly: false,
        reuseReview,
        refreshPolicy: "Reviewed PHAC selected YTD release",
      },
    ],
    runs: [
      {
        ...run,
        id: runId,
        artifactReference: artifacts["geographic_distribution.csv"].url,
        status: "validated_selected_extract",
      },
    ],
    observations: original.observations.map((row) => ({
      ...row,
      id: row.id.replace(run.id, runId),
      provenance: { ...row.provenance, ingestionRunId: runId },
      sourceDetails: {
        pruid: row.sourceDetails.pruid,
        pt_name: row.sourceDetails.pt_name,
        num_cases: row.sourceDetails.num_cases,
      },
    })),
  });
  check(
    bundle.observations.length === 13 &&
      bundle.observations.every(
        (row, index) =>
          observationIdentity(row) ===
            observationIdentity(original.observations[index]) &&
          row.value === original.observations[index].value &&
          row.value === Number(row.sourceDetails.num_cases) &&
          row.status === "reported",
      ),
    "selected observation drift",
  );
  const result = composePhacMeasles(
    usBaseline,
    bundle,
    { ...metadata, reuseReview },
    candidate.diagnostics,
    false,
  );
  const paths = publishedSnapshotPaths(
    result.files["disease-catalog.json"],
    result.files,
  );
  check(
    paths.length === 110 &&
      same(paths.sort(), Object.keys(baseline.files).sort()) &&
      Object.keys(result.files).length === 110 &&
      paths.every(
        (path) =>
          ["measles.json", "measles-details.json"].includes(path) ||
          same(result.files[path], baseline.files[path]),
      ),
    "unrelated resource drift",
  );
  const resourceDigests = Object.fromEntries(
    paths.map((path) => [path, payloadDigest(result.files[path])]),
  );
  const manifest = {
    schemaVersion: 1,
    candidateId,
    sourceDigest: metadata.contentDigest,
    sourceUpdate: metadata.sourceUpdate,
    sourceDataAsOf: metadata.sourceDataAsOf,
    review: reuseReview,
    baselineDigest: payloadDigest(candidate.baselineResourceDigests),
    bundleDigest: payloadDigest(bundle),
    resourceDigests,
  };
  return { bundle, files: result.files, manifest, id: payloadDigest(manifest) };
}
