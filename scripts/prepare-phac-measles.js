import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import { csvParse } from "d3";
import { adaptPhacMeasles } from "../src/lib/surveillance/phacMeasles.js";
import { canonical } from "../src/lib/surveillance/contracts.js";

const root = new URL("../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const metadata = read("data/raw/phac/measles/provenance.json");
const files = new Map();
for (const artifact of metadata.artifacts) {
  const bytes = fs.readFileSync(new URL(artifact.path, root));
  if (
    bytes.length !== artifact.bytes ||
    createHash("sha256").update(bytes).digest("hex") !== artifact.sha256
  )
    throw new Error(`PHAC measles artifact mismatch: ${artifact.path}`);
  files.set(artifact.path.split("/").at(-1), bytes.toString("utf8"));
}
const { bundle, diagnostics } = adaptPhacMeasles(
  {
    geographic: csvParse(files.get("geographic_distribution.csv")),
    globals: csvParse(files.get("global_variables.csv")),
    updateDate: files.get("updateDate.csv"),
    weekly: csvParse(files.get("figure2A-EpiCurvePT.csv")),
  },
  metadata,
  read("src/data/geography/north-america-regions.json"),
);
if (canonical(diagnostics) !== canonical(metadata.expectedDiagnostics))
  throw new Error(
    `PHAC pinned diagnostics mismatch: ${JSON.stringify(diagnostics)}`,
  );
const directory = new URL("data/raw/phac/measles/downloads/prepared/", root);
fs.mkdirSync(directory, { recursive: true });
const output = new URL("phac-measles-local.json", directory);
const temporary = new URL(`phac-measles-local.${randomUUID()}.tmp`, directory);
try {
  fs.writeFileSync(
    temporary,
    JSON.stringify({ localOnly: true, metadata, bundle, diagnostics }),
    { flag: "wx" },
  );
  fs.renameSync(temporary, output);
} finally {
  if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
}
console.log(JSON.stringify(diagnostics, null, 2));
console.log(
  "Private local PHAC candidate written; no published snapshots changed.",
);
