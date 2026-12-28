import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import {
  adaptCdcMeasles,
  cdcMeaslesDiagnostics,
} from "../../src/lib/surveillance/cdcMeasles.js";

const root = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const metadata = read("data/raw/cdc/measles/provenance.json");
for (const artifact of metadata.artifacts) {
  const bytes = fs.readFileSync(new URL(artifact.path, root));
  if (
    bytes.length !== artifact.bytes ||
    createHash("sha256").update(bytes).digest("hex") !== artifact.sha256
  )
    throw new Error(`CDC measles artifact mismatch: ${artifact.path}`);
}
const bundle = adaptCdcMeasles(
  read(metadata.artifacts[0].path),
  metadata,
  read("src/data/geography/north-america-regions.json"),
);
const diagnostics = cdcMeaslesDiagnostics(bundle);
if (
  JSON.stringify(diagnostics) !== JSON.stringify(metadata.expectedDiagnostics)
)
  throw new Error(
    `CDC measles pinned diagnostics mismatch: ${JSON.stringify(diagnostics)}`,
  );

const directory = new URL("data/raw/cdc/measles/downloads/prepared/", root);
fs.mkdirSync(directory, { recursive: true });
const output = new URL("cdc-measles-local.json", directory);
const temporary = new URL(`cdc-measles-local.${randomUUID()}.tmp`, directory);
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
  "Private local CDC candidate written; no published snapshots changed.",
);
