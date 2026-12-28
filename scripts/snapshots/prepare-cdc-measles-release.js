import fs from "node:fs";
import { createHash } from "node:crypto";
import { format } from "prettier";
import { buildNationalSnapshots } from "./build-snapshots.js";
import {
  selectCdcMeaslesRelease,
  buildCdcMeaslesRelease,
} from "./build-cdc-measles-release.js";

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
const extract = selectCdcMeaslesRelease(
  read(metadata.artifacts[0].path),
  metadata,
  read("src/data/geography/north-america-regions.json"),
  read("data/raw/cdc/measles/downloads/prepared/cdc-measles-local.json"),
);
const { summary } = buildCdcMeaslesRelease(
  buildNationalSnapshots(),
  extract,
  metadata,
);
const target = new URL("src/data/surveillance/cdc-measles.json", root);
const temporary = new URL("src/data/surveillance/cdc-measles.json.tmp", root);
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
console.log("Prepared selected CDC release; no database sync or deployment.");
