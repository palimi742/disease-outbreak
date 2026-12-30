import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import { buildSnapshots } from "./build-snapshots.js";
import { prepareNational } from "../prepare/prepare-who-national.js";
import { buildNationalCandidate } from "./build-national-candidate.js";
import { addRegionalPreview } from "../prepare/regional-preview.js";
import { addWorldReports } from "../prepare/world-reports.js";
import {
  selectNationalRelease,
  composeNationalRelease,
} from "./build-national-release.js";

const baseline = buildSnapshots(),
  uk = [];
const original = prepareNational(uk);
const files = buildNationalCandidate(
  baseline.files["disease-catalog.json"],
  original,
);
addRegionalPreview(files);
addWorldReports(files, uk);
const release = selectNationalRelease(original, files);
const candidate = composeNationalRelease(baseline, release);
const out = new URL(
  "../../data/raw/national/downloads/selected-release.json",
  import.meta.url,
);
writeFileSync(out, JSON.stringify(release, null, 2) + "\n");
console.log({
  diseases: candidate.files["disease-catalog.json"].diseases.length,
  resources: Object.keys(candidate.files).length,
  observations: release.bundles.reduce(
    (sum, b) => sum + b.observations.length,
    0,
  ),
  selectionDigest: createHash("sha256")
    .update(canonical(release))
    .digest("hex"),
});
