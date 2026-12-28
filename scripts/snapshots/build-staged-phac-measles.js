import { createHash } from "node:crypto";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import { adaptStagedPhacMeasles } from "../../src/lib/surveillance/phacMeasles.js";
import { composePhacMeasles } from "./build-phac-measles-candidate.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";

const equal = (a, b) => canonical(a) === canonical(b);
export const payloadDigest = (payload) =>
  createHash("sha256").update(canonical(payload)).digest("hex");
const check = (condition, message) => {
  if (!condition) throw new Error(`Invalid staged PHAC candidate: ${message}`);
};

export function buildStagedPhacMeasles({
  raw,
  metadata,
  geometry,
  baseline,
  usBaseline,
}) {
  const { bundle, diagnostics } = adaptStagedPhacMeasles(
    raw,
    metadata,
    geometry,
  );
  const candidate = composePhacMeasles(
    usBaseline,
    bundle,
    metadata,
    diagnostics,
    true,
  );
  const paths = publishedSnapshotPaths(
    baseline.files["disease-catalog.json"],
    baseline.files,
  );
  const candidatePaths = publishedSnapshotPaths(
    candidate.files["disease-catalog.json"],
    candidate.files,
  );
  check(
    paths.length === 110 &&
      equal(paths, candidatePaths) &&
      paths.length === Object.keys(baseline.files).length &&
      paths.length === Object.keys(candidate.files).length &&
      candidate.summary.unchangedNationalRows === 135 &&
      candidate.summary.unchangedCdcRows === 52 &&
      diagnostics.jurisdictions === 13 &&
      equal(baseline.bundles.slice(0, -1), usBaseline.bundles) &&
      baseline.bundles.at(-1)?.datasets[0]?.id === metadata.datasetId &&
      baseline.bundles.at(-1)?.datasets[0]?.localOnly === false,
    "unexpected accepted baseline or resource set",
  );
  const previousMap = baseline.files["measles.json"];
  const previousDetails = baseline.files["measles-details.json"];
  const map = candidate.files["measles.json"];
  const details = candidate.files["measles-details.json"];
  const previousCanadian = previousMap.regionalObservations.filter(
    ([, row]) => row.countryCode === "CAN",
  );
  const nextCanadian = map.regionalObservations.filter(
    ([, row]) => row.countryCode === "CAN",
  );
  check(
    previousCanadian.length === 13 &&
      nextCanadian.length === 13 &&
      equal(
        previousCanadian.map(([id]) => id).sort(),
        nextCanadian.map(([id]) => id).sort(),
      ) &&
      equal(previousMap.observations, map.observations) &&
      equal(
        previousMap.regionalObservations.filter(
          ([, row]) => row.countryCode !== "CAN",
        ),
        map.regionalObservations.filter(([, row]) => row.countryCode !== "CAN"),
      ) &&
      equal(previousMap.regionalCoverage.USA, map.regionalCoverage.USA) &&
      equal(
        previousMap.sourceProfiles &&
          Object.fromEntries(
            Object.entries(previousMap.sourceProfiles).filter(
              ([id]) => id !== metadata.source.id,
            ),
          ),
        Object.fromEntries(
          Object.entries(map.sourceProfiles).filter(
            ([id]) => id !== metadata.source.id,
          ),
        ),
      ) &&
      equal(
        Object.fromEntries(
          Object.entries(previousDetails.sourceProfiles).filter(
            ([id]) => id !== metadata.source.id,
          ),
        ),
        Object.fromEntries(
          Object.entries(details.sourceProfiles).filter(
            ([id]) => id !== metadata.source.id,
          ),
        ),
      ) &&
      Object.entries(previousDetails.observations).every(
        ([id, row]) =>
          (row.countryCode === "CAN" &&
            row.observedLocationLevel === "subnational") ||
          equal(row, details.observations[id]),
      ) &&
      equal(
        baseline.files["disease-catalog.json"],
        candidate.files["disease-catalog.json"],
      ),
    "unexpected changes outside Canadian regional records",
  );
  const allowed = new Set(["measles.json", "measles-details.json"]);
  const changedPaths = paths.filter(
    (p) => !equal(baseline.files[p], candidate.files[p]),
  );
  check(
    changedPaths.every((p) => allowed.has(p)),
    "unrelated published resource changed",
  );
  const baselineResourceDigests = Object.fromEntries(
    paths.map((p) => [p, payloadDigest(baseline.files[p])]),
  );
  const candidateResourceDigests = Object.fromEntries(
    paths.map((p) => [p, payloadDigest(candidate.files[p])]),
  );
  return {
    bundle,
    diagnostics,
    files: candidate.files,
    summary: {
      ...candidate.summary,
      unchangedPublishedResources: paths.length - changedPaths.length,
      changedPaths,
      previousCanadianRows: previousCanadian.length,
      regionalTotal: diagnostics.regionalTotal,
      internationalVisitors: diagnostics.internationalVisitors,
      overallTotal: diagnostics.overallTotal,
    },
    baselineResourceDigests,
    candidateResourceDigests,
  };
}
