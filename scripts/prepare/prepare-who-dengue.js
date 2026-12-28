import { format } from "prettier";
import fs from "node:fs";
import { createHash } from "node:crypto";
import {
  adaptWhoDengue,
  latestWhoDengue,
} from "../../src/lib/surveillance/whoDengue.js";
const root = new URL("../../", import.meta.url);
const metadata = JSON.parse(
  fs.readFileSync(new URL("data/raw/who/dengue/provenance.json", root)),
);
const bytes = fs.readFileSync(new URL(metadata.artifactReference, root));
if (createHash("sha256").update(bytes).digest("hex") !== metadata.artifactHash)
  throw new Error("WHO artifact SHA-256 mismatch");
const bundle = adaptWhoDengue(JSON.parse(bytes), metadata);
const weekly = latestWhoDengue(bundle, "week", metadata.sourceDataAsOf);
const monthly = latestWhoDengue(bundle, "month", metadata.sourceDataAsOf);
const observations = [...weekly, ...monthly];
const used = new Set(observations.map((r) => r.seriesId));
const snapshot = {
  metadata,
  ...bundle,
  series: bundle.series.filter((s) => used.has(s.id)),
  observations,
  coverage: {
    rawRecords: bundle.observations.length,
    rawLocations: bundle.locations.length,
    weeklyLocations: weekly.length,
    weeklyReported: weekly.filter((r) => r.status === "reported").length,
    monthlyLocations: monthly.length,
    monthlyReported: monthly.filter((r) => r.status === "reported").length,
    reportedLocations: new Set(
      observations
        .filter((row) => row.status === "reported")
        .map((row) => row.sourceDetails.ISO3),
    ).size,
  },
};
const path = new URL("src/data/surveillance/who-dengue.json", root);
// Validation and serialization finish before the accepted serving file is replaced.
const temporary = new URL("src/data/surveillance/who-dengue.json.tmp", root);
fs.writeFileSync(
  temporary,
  await format(JSON.stringify(snapshot), { parser: "json" }),
);
fs.renameSync(temporary, path);
console.log(snapshot.coverage);
