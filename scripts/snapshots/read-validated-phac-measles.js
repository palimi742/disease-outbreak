import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readStagedPhacMeasles } from "../prepare/read-staged-phac-measles.js";
import { buildSnapshots, buildUsRegionalSnapshots } from "./build-snapshots.js";
import {
  buildStagedPhacMeasles,
  payloadDigest,
} from "./build-staged-phac-measles.js";

const root = new URL("../../", import.meta.url);
const read = async (relative) =>
  JSON.parse(await fs.readFile(new URL(relative, root), "utf8"));
const source = "data/raw/phac/measles/";

export function candidateManifest(candidate, metadata, matchesPinnedRelease) {
  return {
    schemaVersion: 1,
    localOnly: true,
    status: "validated_private_candidate",
    publicRedistributionCleared: false,
    sourceContentDigest: metadata.contentDigest,
    matchesPinnedRelease,
    baselineDigest: payloadDigest(candidate.baselineResourceDigests),
    baselineResourceDigests: candidate.baselineResourceDigests,
    candidateResourceDigests: candidate.candidateResourceDigests,
    bundleDigest: payloadDigest(candidate.bundle),
    metadata,
    diagnostics: candidate.diagnostics,
    summary: candidate.summary,
  };
}

export async function rebuildStagedCandidate() {
  const pinned = await read(source + "provenance.json");
  const { metadata, raw, matchesPinnedRelease, files } =
    await readStagedPhacMeasles({
      root: fileURLToPath(new URL(source + "downloads/staged/", root)),
      pinned,
      reviewedSchema: await read(
        "scripts/prepare/phac-measles-global-schema.json",
      ),
    });
  const baseline = buildSnapshots();
  for (const [name, payload] of Object.entries(baseline.files)) {
    if (
      payloadDigest(await read("src/data/maps/" + name)) !==
      payloadDigest(payload)
    )
      throw new Error(`Published static baseline differs: ${name}`);
  }
  const candidate = buildStagedPhacMeasles({
    metadata,
    raw,
    geometry: await read("src/data/geography/north-america-regions.json"),
    baseline,
    usBaseline: buildUsRegionalSnapshots(),
  });
  return { candidate, metadata, matchesPinnedRelease, files, pinned, baseline };
}
