import { digest, resourceDigests } from "./import.js";
import { publicationSchema } from "./phac-development-publication.js";
import { acceptBundle } from "../src/lib/surveillance/contracts.js";
import { composePhacMeasles } from "../scripts/snapshots/build-phac-measles-candidate.js";

const pair = ["measles-details.json", "measles.json"];
const same = (a, b) => digest(a) === digest(b);
const id = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const check = (condition, message) => {
  if (!condition) throw new Error("Promotion plan rejected: " + message);
};

// First-promotion plan only. The expected baseline is the verified tracked
// release, NOT a live production fingerprint or an authorization to publish.
export function buildPhacPromotionPlan(plan, context, selected = null) {
  const { baseline, usBaseline } = context;
  const hashes = resourceDigests(baseline.files);
  const anchor = digest(hashes);
  check(
    plan.snapshots === 110 &&
      Object.keys(hashes).length === 110 &&
      plan.baselineDigest === anchor &&
      [
        plan.candidateId,
        plan.expectedReleaseId,
        plan.sourceDigest,
        plan.selectedCandidateId,
      ].every(id) &&
      ["unchanged", "review_required"].includes(plan.status),
    "tracked baseline or selected identity differs",
  );
  const summary = {
    selectedReleaseId: plan.expectedReleaseId,
    candidateId: plan.candidateId,
    sourceDigest: plan.sourceDigest,
    sourceUpdate: plan.sourceUpdate,
    sourceDataAsOf: plan.sourceDataAsOf,
    expectedPublicBaselineDigest: anchor,
    snapshots: 110,
    productionBaselineVerified: false,
    publicPublicationPerformed: false,
  };
  if (plan.status === "review_required") {
    check(
      plan.candidateId !== plan.selectedCandidateId,
      "conflicting selection",
    );
    return { status: "awaiting_development_review", ...summary };
  }
  check(plan.candidateId === plan.selectedCandidateId, "conflicting selection");
  if (plan.expectedReleaseId === anchor) {
    check(plan.candidateId === anchor, "pinned selection differs");
    return { status: "no_new_release", ...summary };
  }

  const { manifest, bundle } = selected ?? {};
  check(
    selected?.id === plan.expectedReleaseId &&
      plan.candidateId !== anchor &&
      selected.candidate_id === plan.candidateId &&
      selected.source_digest === plan.sourceDigest &&
      selected.source_update === plan.sourceUpdate &&
      selected.data_as_of === plan.sourceDataAsOf &&
      selected.baseline_digest === anchor &&
      selected.parent_id !== null &&
      id(selected.parent_id) &&
      manifest?.schemaVersion === 1 &&
      digest(manifest) === selected.id &&
      manifest.candidateId === plan.candidateId &&
      manifest.sourceDigest === plan.sourceDigest &&
      manifest.sourceUpdate === plan.sourceUpdate &&
      manifest.sourceDataAsOf === plan.sourceDataAsOf &&
      manifest.baselineDigest === anchor &&
      manifest.review?.status ===
        "reviewed_noncommercial_release_preparation" &&
      manifest.review.scope === "phac-regional-ytd-aggregates-only" &&
      manifest.review.candidateId === plan.candidateId &&
      digest(bundle) === manifest.bundleDigest &&
      same(selected.resource_digests, manifest.resourceDigests),
    "reviewed ledger identity differs",
  );

  acceptBundle(bundle);
  const pinned = baseline.bundles.at(-1);
  const [dataset] = bundle.datasets;
  const [run] = bundle.runs;
  const [source] = bundle.sources;
  const rows = bundle.observations;
  const pinnedDataset = pinned.datasets[0];
  const pinnedSource = pinned.sources[0];
  check(
    bundle.sources.length === 1 &&
      bundle.datasets.length === 1 &&
      bundle.runs.length === 1 &&
      same(source, { ...pinnedSource, attribution: source.attribution }) &&
      same(dataset, {
        ...pinnedDataset,
        attribution: source.attribution,
        refreshPolicy: "Reviewed PHAC selected YTD release",
        reuseReview: manifest.review,
      }) &&
      dataset.localOnly === false &&
      same(bundle.locations, pinned.locations) &&
      same(bundle.series, pinned.series) &&
      same(bundle.definitions, pinned.definitions) &&
      run.datasetId === dataset.id &&
      run.status === "validated_selected_extract" &&
      run.artifactSetDigest === plan.sourceDigest &&
      run.artifactReference === pinned.runs[0].artifactReference &&
      id(run.artifactHash) &&
      run.sourceDataAsOf === plan.sourceDataAsOf &&
      plan.sourceDataAsOf >= pinned.runs[0].sourceDataAsOf &&
      /^\d{4}-\d{2}-\d{2}$/.test(manifest.review.reviewedOn) &&
      manifest.review.reviewedOn >= run.retrievedOn &&
      rows.length === 13 &&
      same(
        rows.map((row) => row.seriesId).sort(),
        pinned.observations.map((row) => row.seriesId).sort(),
      ),
    "selected aggregate scope or provenance differs",
  );
  const profile = selected.measles_details?.sourceProfiles?.[source.id];
  check(
    profile?.sourceUpdate === plan.sourceUpdate &&
      profile.sourceDataAsOf === plan.sourceDataAsOf &&
      profile.retrievedOn === run.retrievedOn &&
      same(profile.source, source) &&
      same(profile.reuseReview, manifest.review) &&
      rows.every((row) => {
        const stream = bundle.series.find((s) => s.id === row.seriesId);
        const location = bundle.locations.find(
          (l) => l.id === stream.locationId,
        );
        const detail = row.sourceDetails;
        return (
          same(row.period, {
            ...pinned.observations[0].period,
            end: plan.sourceDataAsOf,
          }) &&
          row.status === "reported" &&
          row.provisional === true &&
          Number.isSafeInteger(row.value) &&
          row.value >= 0 &&
          same(Object.keys(detail).sort(), ["num_cases", "pruid", "pt_name"]) &&
          detail.pruid === location.externalCodes.pruid &&
          detail.pt_name === location.name &&
          typeof detail.num_cases === "string" &&
          /^\d+$/.test(detail.num_cases) &&
          Number(detail.num_cases) === row.value &&
          row.provenance.ingestionRunId === run.id &&
          row.provenance.valueOrigin === "source_reported" &&
          same(row.provenance.periodEvidence, profile.periodEvidence)
        );
      }),
    "unexpected selected reporting period or row",
  );
  // Recompose the public pair from the selected aggregate bundle, using only
  // tracked WHO/CDC and other disease data. No private originals are accessed.
  const result = composePhacMeasles(
    usBaseline,
    bundle,
    profile,
    {
      jurisdictions: 13,
      mappedReports: 13,
      mappedZeros: rows.filter((r) => r.value === 0).length,
      unmappedReports: 0,
    },
    false,
  );
  const next = resourceDigests(result.files);
  check(
    same(result.files["measles.json"], selected.measles_map) &&
      same(result.files["measles-details.json"], selected.measles_details) &&
      same(next, manifest.resourceDigests) &&
      same(Object.keys(next).sort(), Object.keys(hashes).sort()) &&
      Object.keys(hashes).every(
        (path) => pair.includes(path) || hashes[path] === next[path],
      ) &&
      pair.every((path) => hashes[path] !== next[path]),
    "reviewed snapshots differ or unrelated resources changed",
  );
  const promotion = {
    ...summary,
    targetResourceDigest: digest(next),
    selectedBundleDigest: manifest.bundleDigest,
    changedPaths: pair,
    unchangedResources: 108,
    regionalObservations: rows.length,
  };
  return {
    status: "promotion_review_required",
    ...promotion,
    promotionDigest: digest(promotion),
  };
}

export async function planPhacPromotion(
  sql,
  plan,
  context,
  schema = publicationSchema,
) {
  check(
    schema === publicationSchema || /^test_[a-f0-9]{32}$/.test(schema),
    "unsafe selection schema",
  );
  // No second full snapshot download; the caller has verified all 110 ledger
  // resources in this same read-only repeatable-read transaction.
  const selected =
    plan.status === "unchanged" &&
    plan.expectedReleaseId !== plan.baselineDigest
      ? (
          await sql`SELECT id,candidate_id,source_digest,source_update,data_as_of,baseline_digest,parent_id,
          resource_digests,manifest,bundle,measles_map,measles_details
          FROM ${sql(schema + ".reviewed_releases")} WHERE id=${plan.expectedReleaseId}`
        )[0]
      : null;
  return buildPhacPromotionPlan(plan, context, selected);
}
