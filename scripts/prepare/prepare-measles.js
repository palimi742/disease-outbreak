import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  adaptWhoMeasles,
  selectWhoMeaslesPreview,
} from "../../src/lib/surveillance/whoMeasles.js";

const root = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const metadata = read("data/raw/who/measles/provenance.json");
for (const artifact of metadata.artifacts) {
  const bytes = fs.readFileSync(new URL(artifact.path, root));
  if (
    bytes.length !== artifact.bytes ||
    createHash("sha256").update(bytes).digest("hex") !== artifact.sha256
  )
    throw new Error(`WHO measles artifact mismatch: ${artifact.path}`);
}
const raw = JSON.parse(
  execFileSync(
    "python3",
    [
      fileURLToPath(new URL("scripts/prepare/read-who-measles.py", root)),
      fileURLToPath(new URL(metadata.artifacts[0].path, root)),
    ],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
  ),
);
const codes = read("src/data/geography/country-codes.json");
const world = read("src/data/geography/countries-110m.json");
const mappedCodes = new Set(
  world.objects.countries.geometries
    .map((g) => g.properties?.adm0_a3 ?? codes[String(g.id).padStart(3, "0")])
    .filter(Boolean),
);
const bundle = adaptWhoMeasles(raw, metadata, new Set(Object.values(codes)));
const preview = selectWhoMeaslesPreview(bundle, metadata, mappedCodes);
const current = bundle.observations.filter(
  (r) => r.period.year === metadata.year,
);
const historical = bundle.observations.filter(
  (r) => r.period.year < metadata.year,
);
const diagnostics = {
  rawRecords: bundle.observations.length,
  countries: bundle.locations.length,
  mappedCountries: bundle.locations.filter((l) =>
    mappedCodes.has(l.externalCodes.iso3),
  ).length,
  currentYearRecords: current.length,
  historicalRecords: historical.length,
  historicalMissing: historical.filter((r) => r.status === "missing").length,
  historicalInvalid: historical.filter((r) => r.status === "invalid").length,
  currentYearCountries: new Set(current.map((r) => r.seriesId)).size,
  mappedCurrentYearCountries: preview.mappedReportersInYear,
  selectedMonth: preview.selection.period.start,
  selectedCountryRows: preview.selection.countryRows,
  selectedMappedReports: preview.selection.mappedReported,
  selectedMappedZeros: preview.selection.mappedZeros,
};
if (
  JSON.stringify(diagnostics) !== JSON.stringify(metadata.expectedDiagnostics)
)
  throw new Error(
    `WHO measles pinned diagnostics mismatch: ${JSON.stringify(diagnostics)}`,
  );
// Independently compare year totals to the reviewed WHO companion workbook and
// presentation. This is a diagnostic, never the value used on a map.
for (const [year, expected] of Object.entries(
  metadata.reconciledAnnualTotals,
)) {
  const rows = bundle.observations.filter(
    (r) => r.period.year === Number(year),
  );
  const sourceTotal = rows
    .filter((r) => r.sourceDetails["Measles \ntotal"] !== null)
    .reduce((sum, r) => sum + Number(r.sourceDetails["Measles \ntotal"]), 0);
  if (sourceTotal !== expected)
    throw new Error(`WHO measles annual reconciliation mismatch: ${year}`);
}

// Nothing in src/data or the published-resource builder reads this file.
// Keep full historical observations in the private archive; the proposed
// current preview consists only of IDs from the chosen common closed month.
const directory = new URL("data/raw/who/measles/downloads/prepared/", root);
fs.mkdirSync(directory, { recursive: true });
const output = new URL("who-measles-local.json", directory);
const temporary = new URL(`who-measles-local.${randomUUID()}.tmp`, directory);
try {
  fs.writeFileSync(
    temporary,
    JSON.stringify({
      localOnly: true,
      metadata,
      archivedBundle: bundle,
      preview,
      diagnostics,
    }),
    { flag: "wx" },
  );
  fs.renameSync(temporary, output);
} finally {
  if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
}
console.log(JSON.stringify(diagnostics, null, 2));
console.log("Private local candidate written; no published snapshots changed.");
