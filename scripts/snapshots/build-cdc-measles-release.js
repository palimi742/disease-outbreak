import { createHash } from "node:crypto";
import {
  acceptBundle,
  canonical,
} from "../../src/lib/surveillance/contracts.js";
import {
  adaptCdcMeasles,
  cdcMeaslesDiagnostics,
} from "../../src/lib/surveillance/cdcMeasles.js";
import { composeCdcMeasles } from "./build-cdc-measles-candidate.js";

const equal = (a, b) => canonical(a) === canonical(b);
const digest = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
const check = (condition, message) => {
  if (!condition) throw new Error(`Invalid CDC measles release: ${message}`);
};
export const releaseReview = {
  status: "owner_approved_release_preparation",
  reviewedOn: "2026-12-24",
  publicRedistributionCleared: true,
  basis:
    "Faithful extraction of CDC-published aggregate jurisdiction counts under the reviewed agency material-use conditions; no CDC endorsement or separate written authorization claimed.",
  disclaimer:
    "Outbreak Tracker is independent and is not endorsed by CDC, ATSDR, HHS or the US government.",
};

// Pin the exact selected, validated release bundle (not the original workbook
// or the private candidate). Future source refreshes require a reviewed pin.
const selectedBundleDigest =
  "a26b0134e2f0b7ba0eea7b2fac4fc116b9e93c0a51e0135dd091c16e1d86e3b7";

export function selectCdcMeaslesRelease(
  raw,
  metadata,
  geometry,
  privateCandidate,
) {
  const original = adaptCdcMeasles(raw, metadata, geometry);
  const diagnostics = cdcMeaslesDiagnostics(original);
  check(
    privateCandidate.localOnly === true &&
      equal(privateCandidate.metadata, metadata) &&
      equal(privateCandidate.bundle, original) &&
      equal(privateCandidate.diagnostics, diagnostics) &&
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
      id: `${runId}:${row.provenance.sourceRecordLocator.replace("data[", "data:").replace("]", "")}`,
      provenance: { ...row.provenance, ingestionRunId: runId },
    })),
  });
  return { schemaVersion: 1, bundle };
}

export function buildCdcMeaslesRelease(baseline, extract, metadata) {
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
      bundle.runs[0].artifactReference === metadata.artifacts[0].url &&
      equal(cdcMeaslesDiagnostics(bundle), metadata.expectedDiagnostics),
    "publication scope or source provenance mismatch",
  );
  return composeCdcMeasles(
    baseline,
    bundle,
    { ...metadata, reuseReview: releaseReview },
    false,
  );
}
