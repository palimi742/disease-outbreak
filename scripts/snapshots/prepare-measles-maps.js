import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import { buildBaselineSnapshots } from "./build-snapshots.js";
import { buildMeaslesCandidate } from "./build-measles-candidate.js";

const root = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const metadata = read("data/raw/who/measles/provenance.json");
const local = read(
  "data/raw/who/measles/downloads/prepared/who-measles-local.json",
);
const codes = read("src/data/geography/country-codes.json");
const world = read("src/data/geography/countries-110m.json");
const mappedCodes = new Set(
  world.objects.countries.geometries
    .map((g) => g.properties?.adm0_a3 ?? codes[String(g.id).padStart(3, "0")])
    .filter(Boolean),
);
const baseline = buildBaselineSnapshots();
// Ensure the existing normal build matches all committed/generated resources.
for (const [path, value] of Object.entries(baseline.files)) {
  const existing = read(`src/data/maps/${path}`);
  if (path === "disease-catalog.json")
    existing.diseases = existing.diseases.filter(({ id }) => id !== "measles");
  if (canonical(existing) !== canonical(value))
    throw new Error(`Existing snapshot differs from rebuilt baseline: ${path}`);
}
const candidate = buildMeaslesCandidate(baseline, local, metadata, mappedCodes);
if (
  candidate.summary.baselineResources !== 108 ||
  candidate.summary.candidateResources !== 110 ||
  candidate.summary.sourceRows !==
    metadata.expectedDiagnostics.selectedCountryRows ||
  candidate.summary.mappedReports !==
    metadata.expectedDiagnostics.selectedMappedReports ||
  candidate.summary.mappedZeros !==
    metadata.expectedDiagnostics.selectedMappedZeros
)
  throw new Error(
    "Private candidate differs from reviewed resource/coverage counts",
  );

// No output path options: this cannot target src/data/maps or the Vercel build.
// Stage the complete private resource set and rename into a new run directory
// on success. Retain earlier candidate directories for comparison.
const parent = new URL("data/raw/who/measles/downloads/candidates/", root);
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
  `Private candidate directory: data/raw/who/measles/downloads/candidates/${id}/`,
);
console.log("Published snapshots, loaders and database sync are unchanged.");
