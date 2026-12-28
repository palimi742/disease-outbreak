import fs from "node:fs";
import { format } from "prettier";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import { buildUsRegionalSnapshots } from "./build-snapshots.js";
import {
  selectPhacMeaslesRelease,
  buildPhacMeaslesRelease,
} from "./build-phac-measles-release.js";
import { readPhacMeaslesInputs } from "../prepare/read-phac-measles-inputs.js";
const root = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const { raw, metadata, geometry } = readPhacMeaslesInputs();
const extract = selectPhacMeaslesRelease(
  raw,
  metadata,
  geometry,
  read("data/raw/phac/measles/downloads/prepared/phac-measles-local.json"),
);
const baseline = buildUsRegionalSnapshots();
const { files, summary } = buildPhacMeaslesRelease(baseline, extract, metadata);
for (const [path, payload] of Object.entries(files)) {
  const current = read(`src/data/maps/${path}`);
  if (
    canonical(current) !== canonical(payload) &&
    canonical(current) !== canonical(baseline.files[path])
  )
    throw new Error(`Unexpected existing snapshot: ${path}`);
}
const target = new URL("src/data/surveillance/phac-measles.json", root);
const temporary = new URL("src/data/surveillance/phac-measles.json.tmp", root);
try {
  fs.writeFileSync(
    temporary,
    await format(JSON.stringify(extract), { parser: "json" }),
    { flag: "wx" },
  );
  fs.renameSync(temporary, target);
} finally {
  if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
}
console.log(JSON.stringify(summary, null, 2));
console.log("Prepared selected PHAC release; no database sync or deployment.");
