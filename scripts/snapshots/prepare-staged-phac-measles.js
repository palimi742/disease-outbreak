import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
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

async function writeCandidate(
  parent,
  candidate,
  metadata,
  matchesPinnedRelease,
) {
  const manifest = {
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
  const id = payloadDigest(manifest);
  const directory = path.join(parent, id);
  await fs.mkdir(parent, { recursive: true, mode: 0o700 });
  const exists = await fs.stat(directory).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (exists) {
    // Verify full candidate on repeat, rather than trusting or overwriting it.
    const parse = async (file) =>
      JSON.parse(await fs.readFile(path.join(directory, file), "utf8"));
    if (
      payloadDigest(await parse("LOCAL-ONLY.json")) !== id ||
      payloadDigest(await parse("phac-bundle.json")) !== manifest.bundleDigest
    )
      throw new Error(
        "Existing private PHAC candidate metadata/bundle is corrupt",
      );
    for (const [name, expected] of Object.entries(
      manifest.candidateResourceDigests,
    ))
      if (payloadDigest(await parse(path.join("maps", name))) !== expected)
        throw new Error(
          `Existing private PHAC candidate resource is corrupt: ${name}`,
        );
    return { id, status: "unchanged" };
  }
  const staging = await fs.mkdtemp(path.join(parent, ".candidate-"));
  const write = async (file, value) => {
    const destination = path.join(staging, file);
    await fs.mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
    await fs.writeFile(destination, JSON.stringify(value), {
      mode: 0o600,
      flag: "wx",
    });
  };
  try {
    for (const [name, payload] of Object.entries(candidate.files))
      await write(path.join("maps", name), payload);
    await write("phac-bundle.json", candidate.bundle);
    await write("LOCAL-ONLY.json", manifest);
    await fs.rename(staging, directory);
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
  return { id, status: "new" };
}

try {
  const pinned = await read(source + "provenance.json");
  const { metadata, raw, matchesPinnedRelease } = await readStagedPhacMeasles({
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
  const result = await writeCandidate(
    fileURLToPath(new URL(source + "downloads/validated/", root)),
    candidate,
    metadata,
    matchesPinnedRelease,
  );
  console.log(
    JSON.stringify(
      {
        ...result,
        sourceContentDigest: metadata.contentDigest,
        matchesPinnedRelease,
        ...candidate.summary,
      },
      null,
      2,
    ),
  );
  console.log(
    "Private validated PHAC candidate only. No preparation of published files, database sync or deployment.",
  );
} catch (error) {
  console.error(`PHAC staged preparation failed: ${error.message}`);
  process.exitCode = 1;
}
