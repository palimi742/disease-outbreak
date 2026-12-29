import fs from "node:fs/promises";
import process from "node:process";
import { checkPhacUpdateMarker } from "./phac-measles.js";
import {
  failureReport,
  markerReport,
  writeMarkerSummary,
} from "../verification/phac-monitor.js";

let report;
try {
  const pinned = JSON.parse(
    await fs.readFile(
      new URL("../../data/raw/phac/measles/provenance.json", import.meta.url),
      "utf8",
    ),
  );
  const result = await checkPhacUpdateMarker({
    pinnedSourceUpdate: pinned.sourceUpdate,
  });
  report = markerReport(result, pinned.sourceDataAsOf);
} catch (error) {
  report = failureReport("marker", error);
}
console.log(JSON.stringify(report));
if (report.severity === "error") process.exitCode = 1;
try {
  await writeMarkerSummary(report);
} catch {
  console.error("Unable to write PHAC workflow summary.");
  process.exitCode = 1;
}
