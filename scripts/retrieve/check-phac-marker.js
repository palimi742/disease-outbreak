import fs from "node:fs/promises";
import process from "node:process";
import { checkPhacUpdateMarker } from "./phac-measles.js";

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
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "marker_newer_than_published")
    console.log(
      "Newer publication marker: local retrieval and review required.",
    );
  if (result.status === "marker_older_than_published") {
    console.error("Regressed publication marker: manual review required.");
    process.exitCode = 1;
  }
  console.log("Metadata only; no observation files retrieved or published.");
} catch (error) {
  console.error(`PHAC marker check failed: ${error.message}`);
  process.exitCode = 1;
}
