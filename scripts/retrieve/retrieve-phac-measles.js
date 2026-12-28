import fs from "node:fs/promises";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { retrievePhacMeasles } from "./phac-measles.js";

const source = new URL("../../data/raw/phac/measles/", import.meta.url);
try {
  const pinned = JSON.parse(
    await fs.readFile(new URL("provenance.json", source), "utf8"),
  );
  const result = await retrievePhacMeasles({
    root: fileURLToPath(new URL("downloads/staged/", source)),
    pinnedArtifacts: pinned.artifacts,
  });
  console.log(JSON.stringify(result, null, 2));
  console.log(
    "Private PHAC files staged only; preparation and publication not performed.",
  );
} catch (error) {
  console.error(`PHAC retrieval failed: ${error.message}`);
  process.exitCode = 1;
}
