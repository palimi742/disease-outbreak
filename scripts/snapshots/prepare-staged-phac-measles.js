import { failureReport, logOperation } from "../verification/phac-monitor.js";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { payloadDigest } from "./build-staged-phac-measles.js";

import {
  candidateManifest,
  rebuildStagedCandidate,
} from "./read-validated-phac-measles.js";

const root = new URL("../../", import.meta.url);
const source = "data/raw/phac/measles/";
async function writeCandidate(
  parent,
  candidate,
  metadata,
  matchesPinnedRelease,
) {
  const manifest = candidateManifest(candidate, metadata, matchesPinnedRelease);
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
  const { candidate, metadata, matchesPinnedRelease } =
    await rebuildStagedCandidate();
  const result = await writeCandidate(
    fileURLToPath(new URL(source + "downloads/validated/", root)),
    candidate,
    metadata,
    matchesPinnedRelease,
  );
  logOperation("prepare", result, metadata);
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
  console.error(JSON.stringify(failureReport("prepare", error)));
  process.exitCode = 1;
}
