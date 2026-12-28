import { createHash } from "node:crypto";
import {
  acceptBundle,
  canonical,
} from "../../src/lib/surveillance/contracts.js";
import { adaptPhacMeasles } from "../../src/lib/surveillance/phacMeasles.js";
import { composePhacMeasles } from "./build-phac-measles-candidate.js";

const equal = (a, b) => canonical(a) === canonical(b);
const digest = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
const check = (condition, message) => {
  if (!condition) throw new Error(`Invalid PHAC measles release: ${message}`);
};
export const releaseReview = {
  status: "reviewed_noncommercial_release_preparation",
  reviewedOn: "2026-12-28",
  basis:
    "Selected original provincial and territorial aggregate counts only; prior Canada.ca accurate noncommercial reproduction review. No dataset-specific OGL declaration or separate written authorization verified.",
  disclaimer:
    "Outbreak Tracker is independent and is not endorsed by the Public Health Agency of Canada or the Government of Canada.",
};
const selectedBundleDigest =
  "76a6270a40a47a22f1514e8ff77035f71f286cc14af0c3c9383a204b31ef2332";

export function selectPhacMeaslesRelease(raw, metadata, geometry, local) {
  const { bundle: original, diagnostics } = adaptPhacMeasles(
    raw,
    metadata,
    geometry,
  );
  check(
    local.localOnly === true &&
      equal(local.metadata, metadata) &&
      equal(local.bundle, original) &&
      equal(local.diagnostics, diagnostics) &&
      equal(diagnostics, metadata.expectedDiagnostics),
    "pinned source and private candidate disagree",
  );
  const run = original.runs[0];
  const runId = `${run.id}:selected-ytd:release-1`;
  const bundle = acceptBundle({
    ...original,
    datasets: [
      { ...original.datasets[0], localOnly: false, reuseReview: releaseReview },
    ],
    runs: [
      {
        ...run,
        id: runId,
        artifactReference: metadata.artifacts[0].url,
        status: "validated_selected_extract",
      },
    ],
    observations: original.observations.map((row) => ({
      ...row,
      id: row.id.replace(run.id, runId),
      provenance: { ...row.provenance, ingestionRunId: runId },
    })),
  });
  return { schemaVersion: 1, bundle };
}

export function buildPhacMeaslesRelease(baseline, extract, metadata) {
  check(
    extract?.schemaVersion === 1 &&
      equal(Object.keys(extract).sort(), ["bundle", "schemaVersion"]) &&
      digest(extract.bundle) === selectedBundleDigest,
    "selected release digest mismatch",
  );
  const bundle = acceptBundle(extract.bundle);
  check(
    equal(bundle.datasets[0].reuseReview, releaseReview) &&
      bundle.datasets[0].localOnly === false &&
      bundle.runs[0].artifactHash === metadata.artifacts[0].sha256 &&
      bundle.runs[0].artifactReference === metadata.artifacts[0].url,
    "scope or provenance mismatch",
  );
  const rows = bundle.observations;
  const expected = metadata.expectedDiagnostics;
  check(
    rows.length === expected.jurisdictions &&
      rows.every(
        (row) =>
          row.status === "reported" &&
          row.value === Number(row.sourceDetails.num_cases),
      ) &&
      rows.filter((row) => row.value === 0).length === expected.mappedZeros &&
      rows.reduce((sum, row) => sum + row.value, 0) === expected.regionalTotal,
    "selected source count mismatch",
  );
  return composePhacMeasles(
    baseline,
    bundle,
    { ...metadata, reuseReview: releaseReview },
    expected,
    false,
  );
}
