import { failureReport, logOperation } from "../verification/phac-monitor.js";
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
  logOperation("retrieve", result);
  console.log(JSON.stringify(result, null, 2));
  console.log(
    "Private PHAC files staged only; preparation and publication not performed.",
  );
} catch (error) {
  console.error(JSON.stringify(failureReport("retrieve", error)));
  process.exitCode = 1;
}
