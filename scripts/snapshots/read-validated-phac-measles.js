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

// Use the same verified tracked baseline for staged and archived candidates.
export async function readPhacProjectionBaseline() {
  const baseline = buildSnapshots();
  for (const [name, payload] of Object.entries(baseline.files)) {
    if (
      payloadDigest(await read("src/data/maps/" + name)) !==
      payloadDigest(payload)
    )
      throw new Error(`Published static baseline differs: ${name}`);
  }
  const geometry = await read("src/data/geography/north-america-regions.json");
  const usBaseline = buildUsRegionalSnapshots();
  return { baseline, geometry, usBaseline };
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
  const { baseline, geometry, usBaseline } = await readPhacProjectionBaseline();
  const candidate = buildStagedPhacMeasles({
    metadata,
    raw,
    geometry,
    baseline,
    usBaseline,
  });
  return {
    candidate,
    metadata,
    matchesPinnedRelease,
    files,
    pinned,
    baseline,
    geometry,
    usBaseline,
  };
}

export async function verifyStoredPhacCandidate(input, id) {
  if (!/^[a-f0-9]{64}$/.test(id ?? "")) throw new Error("Invalid candidate ID");
  const manifest = candidateManifest(
    input.candidate,
    input.metadata,
    input.matchesPinnedRelease,
  );
  if (payloadDigest(manifest) !== id)
    throw new Error("Candidate ID does not match latest validated source");
  const dir = new URL(
    "../../data/raw/phac/measles/downloads/validated/" + id + "/",
    import.meta.url,
  );
  const read = async (path) =>
    JSON.parse(await fs.readFile(new URL(path, dir), "utf8"));
  if (
    payloadDigest(await read("LOCAL-ONLY.json")) !== id ||
    payloadDigest(await read("phac-bundle.json")) !== manifest.bundleDigest
  )
    throw new Error("Stored candidate manifest or bundle differs");
  for (const [path, hash] of Object.entries(manifest.candidateResourceDigests))
    if (payloadDigest(await read("maps/" + path)) !== hash)
      throw new Error("Stored candidate resource differs: " + path);
}
