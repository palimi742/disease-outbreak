import { createHash } from "node:crypto";
import fs from "node:fs";
import { csvParse } from "d3";

export function readPhacMeaslesInputs() {
  const root = new URL("../../", import.meta.url);
  const read = (path) =>
    JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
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
  return {
    metadata,
    raw: {
      geographic: csvParse(files.get("geographic_distribution.csv")),
      globals: csvParse(files.get("global_variables.csv")),
      updateDate: files.get("updateDate.csv"),
      weekly: csvParse(files.get("figure2A-EpiCurvePT.csv")),
    },
    geometry: read("src/data/geography/north-america-regions.json"),
  };
}
