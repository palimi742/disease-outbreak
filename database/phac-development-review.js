import { Buffer } from "node:buffer";
import { digest, resourceDigests } from "./import.js";
import { publicationSchema } from "./phac-development-publication.js";
import { filenames } from "../scripts/retrieve/phac-measles.js";
import { buildReviewedPhacProjection } from "../scripts/snapshots/build-reviewed-phac-projection.js";

const identity = (id) => typeof id === "string" && /^[a-f0-9]{64}$/.test(id);
const validDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const validMarker = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) &&
  validDate(value.slice(0, 10)) &&
  Number.isFinite(Date.parse(value.replace(" ", "T") + "Z")) &&
  new Date(value.replace(" ", "T") + "Z")
    .toISOString()
    .slice(0, 19)
    .replace("T", " ") === value;
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

// The only write entry point requires a deliberate, exact review decision.
export function parseDevelopmentReviewCommand(args) {
  if (args.length === 1 && ["plan", "promotion-plan"].includes(args[0]))
    return { task: args[0] };
  const [
    task,
    approval,
    candidateId,
    sourceDigest,
    expectedReleaseId,
    reviewedOn,
  ] = args;
  check(
    args.length === 6 &&
      task === "publish" &&
      approval === "--approve-selected-noncommercial-release" &&
      [candidateId, sourceDigest, expectedReleaseId].every(identity) &&
      validDate(reviewedOn),
    "Explicit candidate, source, parent and dated review required",
  );
  return {
    task,
    expectedReleaseId,
    review: {
      decision: "approve_selected_noncommercial_release",
      scope: "phac-regional-ytd-aggregates-only",
      candidateId,
      sourceDigest,
      reviewedOn,
    },
  };
}

// Derive the approved scope from verified ledger metadata, never a live marker
// or a GitHub run. No raw CSVs are needed for the read-only plan.
export function classifyDevelopmentReview(current, latest) {
  check(
    current?.status === "verified" &&
      current.snapshots === 110 &&
      latest &&
      [
        current.releaseId,
        current.candidateId,
        current.sourceDigest,
        current.baselineDigest,
        latest.id,
        latest.source_digest,
        latest.baseline_digest,
      ].every(identity) &&
      latest.baseline_digest === current.baselineDigest &&
      validMarker(latest.source_update) &&
      validMarker(current.sourceUpdate) &&
      validDate(latest.data_as_of) &&
      validDate(current.sourceDataAsOf) &&
      latest.source_update >= current.sourceUpdate &&
      latest.data_as_of >= current.sourceDataAsOf,
    "Development publication baseline or source period differs",
  );
  const unchanged = latest.id === current.candidateId;
  check(
    unchanged
      ? latest.source_digest === current.sourceDigest &&
          latest.source_update === current.sourceUpdate &&
          latest.data_as_of === current.sourceDataAsOf
      : latest.source_digest !== current.sourceDigest &&
          latest.source_update > current.sourceUpdate,
    "Conflicting accepted candidate requires manual review",
  );
  return {
    status: unchanged ? "unchanged" : "review_required",
    candidateId: latest.id,
    sourceDigest: latest.source_digest,
    sourceUpdate: latest.source_update,
    sourceDataAsOf: latest.data_as_of,
    expectedReleaseId: current.releaseId,
    baselineDigest: current.baselineDigest,
    selectedCandidateId: current.candidateId,
    snapshots: 110,
    publicPublicationPerformed: false,
  };
}

export async function planDevelopmentReview(
  sql,
  current,
  schema = publicationSchema,
) {
  check(
    schema === publicationSchema || /^test_[a-f0-9]{32}$/.test(schema),
    "Unsafe review schema",
  );
  // The publication role already has access to this metadata-only view.
  const [latest] =
    await sql`SELECT id,source_digest,source_update,data_as_of,baseline_digest
    FROM ${sql(schema + ".accepted_candidate_metadata")} ORDER BY source_update DESC LIMIT 1`;
  return classifyDevelopmentReview(current, latest);
}

// recoverPhacRelease has already checked archived payload hashes and identity.
// Rebuild the selected projection from original bytes using the same adapter;
// the review must match the immutable archived candidate, not a fresh download.
export function buildArchivedReviewedRelease(recovered, context, review) {
  const { release, files: archivedFiles } = recovered;
  check(
    release.id === review.candidateId &&
      release.source_digest === review.sourceDigest &&
      release.id !== release.baseline_digest &&
      release.manifest.matchesPinnedRelease === false &&
      release.manifest.localOnly === true &&
      digest(release.manifest) === release.id &&
      digest(release.bundle) === release.manifest.bundleDigest &&
      digest(resourceDigests(archivedFiles)) === digest(release.resources) &&
      digest(release.resources) ===
        digest(release.manifest.candidateResourceDigests) &&
      digest(resourceDigests(context.baseline.files)) ===
        release.baseline_digest,
    "Archived review does not match accepted candidate and baseline",
  );
  check(
    Object.keys(release.raw_files ?? {})
      .sort()
      .join(",") === [...filenames].sort().join(","),
    "Incomplete archived original files",
  );
  const files = Object.fromEntries(
    filenames.map((name) => {
      const encoded = release.raw_files[name];
      check(typeof encoded === "string", "Invalid archived original encoding");
      const bytes = Buffer.from(encoded, "base64");
      check(
        bytes.length > 0 && bytes.toString("base64") === encoded,
        "Invalid archived original encoding",
      );
      return [name, bytes];
    }),
  );
  const projection = buildReviewedPhacProjection(
    {
      ...context,
      files,
      metadata: release.manifest.metadata,
      matchesPinnedRelease: false,
    },
    review,
  );
  check(
    projection.manifest.candidateId === release.id &&
      projection.manifest.sourceDigest === release.source_digest &&
      projection.manifest.baselineDigest === release.baseline_digest &&
      projection.manifest.sourceUpdate === release.source_update &&
      projection.manifest.sourceDataAsOf === release.data_as_of,
    "Archived projection identity differs",
  );
  return projection;
}
