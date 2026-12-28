import fs from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import { buildNationalSnapshots, buildSnapshots } from "./build-snapshots.js";
import { buildCdcMeaslesCandidate } from "./build-cdc-measles-candidate.js";

const root = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const metadata = read("data/raw/cdc/measles/provenance.json");
const local = read(
  "data/raw/cdc/measles/downloads/prepared/cdc-measles-local.json",
);
// Re-check every pinned artifact; do not trust the prepared JSON on its own.
for (const artifact of metadata.artifacts) {
  const bytes = fs.readFileSync(new URL(artifact.path, root));
  if (
    bytes.length !== artifact.bytes ||
    createHash("sha256").update(bytes).digest("hex") !== artifact.sha256
  )
    throw new Error(`CDC measles artifact mismatch: ${artifact.path}`);
}
const baseline = buildNationalSnapshots();
for (const [path, value] of Object.entries(buildSnapshots().files)) {
  if (canonical(read(`src/data/maps/${path}`)) !== canonical(value))
    throw new Error(`Existing snapshot differs from normal baseline: ${path}`);
}
const candidate = buildCdcMeaslesCandidate(
  baseline,
  local,
  metadata,
  read(metadata.artifacts[0].path),
  read("src/data/geography/north-america-regions.json"),
);
if (
  candidate.summary.baselineResources !== 110 ||
  candidate.summary.candidateResources !== 110 ||
  candidate.summary.existingUnchangedPayloads !== 107 ||
  candidate.summary.unchangedNationalRows !== 135
)
  throw new Error("Unexpected CDC regional candidate resource counts");

// Keep the complete isolated candidate out of normal builds and sync. No
// configurable destination; stage and rename atomically.
const parent = new URL("data/raw/cdc/measles/downloads/candidates/", root);
fs.mkdirSync(parent, { recursive: true });
const id = randomUUID();
const staging = new URL(`.${id}.tmp/`, parent);
const directory = new URL(`${id}/`, parent);
try {
  fs.mkdirSync(staging);
  for (const [path, payload] of Object.entries(candidate.files)) {
    const file = new URL(path, staging);
    fs.mkdirSync(new URL(".", file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(payload));
  }
  fs.writeFileSync(
    new URL("LOCAL-ONLY.json", staging),
    JSON.stringify(
      {
        localOnly: true,
        publicRedistributionCleared: false,
        summary: candidate.summary,
        resources: Object.keys(candidate.files),
      },
      null,
      2,
    ),
  );
  fs.renameSync(staging, directory);
} finally {
  if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true });
}
console.log(JSON.stringify(candidate.summary, null, 2));
console.log(
  `Private CDC candidate directory: data/raw/cdc/measles/downloads/candidates/${id}/`,
);
console.log("Published snapshots, loaders and database sync are unchanged.");
