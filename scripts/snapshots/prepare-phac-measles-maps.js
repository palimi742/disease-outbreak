import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import { buildUsRegionalSnapshots, buildSnapshots } from "./build-snapshots.js";
import { buildPhacMeaslesCandidate } from "./build-phac-measles-candidate.js";
import { readPhacMeaslesInputs } from "../prepare/read-phac-measles-inputs.js";
const root = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const { metadata, raw, geometry } = readPhacMeaslesInputs();
const local = read(
  "data/raw/phac/measles/downloads/prepared/phac-measles-local.json",
);
const baseline = buildUsRegionalSnapshots();
for (const [path, value] of Object.entries(buildSnapshots().files)) {
  if (canonical(read(`src/data/maps/${path}`)) !== canonical(value))
    throw new Error(`Existing snapshot differs from normal baseline: ${path}`);
}
const candidate = buildPhacMeaslesCandidate(
  baseline,
  local,
  metadata,
  raw,
  geometry,
);
if (
  candidate.summary.baselineResources !== 110 ||
  candidate.summary.candidateResources !== 110 ||
  candidate.summary.existingUnchangedPayloads !== 107 ||
  candidate.summary.unchangedNationalRows !== 135 ||
  candidate.summary.unchangedCdcRows !== 52 ||
  candidate.summary.phacRows !== 13
)
  throw new Error("Unexpected PHAC candidate resource counts");

// Keep the complete isolated candidate out of normal builds and sync. No
// configurable destination; stage and rename atomically.
const parent = new URL("data/raw/phac/measles/downloads/candidates/", root);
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
  `Private PHAC candidate directory: data/raw/phac/measles/downloads/candidates/${id}/`,
);
console.log("Published snapshots, loaders and database sync are unchanged.");
