import fs from "node:fs";
import { format } from "prettier";
import { buildBaselineSnapshots } from "./build-snapshots.js";
import {
  buildMeaslesRelease,
  selectMeaslesRelease,
} from "./build-measles-release.js";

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
const extract = selectMeaslesRelease(
  buildBaselineSnapshots(),
  local,
  metadata,
  mappedCodes,
);
const { map } = buildMeaslesRelease(extract, metadata, mappedCodes);
const target = new URL("src/data/surveillance/measles.json", root);
const temporary = new URL("src/data/surveillance/measles.json.tmp", root);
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
console.log(
  `Prepared selected Measles extract: ${map.period.start} to ${map.period.end}, ${map.observations.length} source rows, ${map.coverage.mappedReports} mapped reports, ${map.coverage.mappedZeros} mapped zeros. No private archive included.`,
);
