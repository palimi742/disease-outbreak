import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { readPhacMeaslesInputs } from "./read-phac-measles-inputs.js";
import { adaptPhacMeasles } from "../../src/lib/surveillance/phacMeasles.js";
import { canonical } from "../../src/lib/surveillance/contracts.js";

const root = new URL("../../", import.meta.url);
const { metadata, raw, geometry } = readPhacMeaslesInputs();
const { bundle, diagnostics } = adaptPhacMeasles(raw, metadata, geometry);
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
