import { reportBundles } from "./national-reports.js";
import { detectionFields } from "../../src/lib/surveillance/nationalCatalog.js";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseFlunet } from "./prepare-flunet.js";
import {
  nationalBundle,
  respiratoryRows,
  latestReports,
  rubellaRows,
} from "../../src/lib/surveillance/whoNational.js";
const path = (p) => fileURLToPath(new URL("../../" + p, import.meta.url));
function verified(artifact) {
  const bytes = readFileSync(path(artifact.path));
  if (createHash("sha256").update(bytes).digest("hex") !== artifact.sha256)
    throw new Error("Unreviewed artifact: " + artifact.path);
  return bytes;
}
export function prepareNational(ukReports = []) {
  const meta = JSON.parse(
    readFileSync(path("data/raw/who/measles/provenance.json")),
  );
  const lookup = JSON.parse(
    readFileSync(path("src/data/geography/country-codes.json")),
  );
  const codes = new Set(Object.values(lookup));
  const extract = {
    path: "data/raw/national/downloads/2026-12-29-expanded.json",
    sha256: "97ea7c8defa203076bdba49cf27bbf0200cad98b73501221f8a9b321f51b4ce0",
  };
  const artifact = meta.artifacts[0];
  verified(artifact);
  const raw = JSON.parse(
    execFileSync(
      "python3",
      [path("scripts/prepare/read-who-measles.py"), path(artifact.path)],
      { maxBuffer: 32 * 1024 * 1024 },
    ),
  );
  const flu = {
    path: "data/raw/who/flunet/VIW_FNT.csv",
    sha256: "226ab1259f098c868a3df716e2a5ee470caa70edf1350fd439e31959c3fa4ac9",
  };
  const { rows } = parseFlunet(verified(flu).toString("utf8"));
  // FluNet reports the four UK nations separately. Kosovo uses the FluNet XKX code.
  codes.add("XKX");
  const nations = {
    X09: "GB-ENG",
    X10: "GB-WLS",
    X11: "GB-NIR",
    X12: "GB-SCT",
  };
  const uk = rows.filter(
    (r) =>
      Object.hasOwn(nations, r.COUNTRY_CODE) &&
      r.ISO_YEAR === "2026" &&
      r.ISO_WEEKSTARTDATE <= "2026-12-07",
  );
  for (const r of latestReports(respiratoryRows(uk, "rsv", true)))
    ukReports.push({ ...r, code: nations[r.code] });
  const excluded = new Set(["X09", "X10", "X11", "X12"]);
  const respiratory = rows.filter(
    (r) =>
      r.ISO_YEAR === "2026" &&
      r.ISO_WEEKSTARTDATE <= "2026-12-07" &&
      !excluded.has(r.COUNTRY_CODE),
  );
  return [
    ...reportBundles(JSON.parse(verified(extract)), extract, lookup),
    nationalBundle(
      "rubella",
      latestReports(rubellaRows(raw, null)),
      {
        source: { ...meta.source, id: "who-monthly-rubella" },
        artifact,
        retrievedOn: meta.retrievedOn,
      },
      codes,
    ),
    ...["rsv", ...Object.keys(detectionFields)].map((id) =>
      nationalBundle(
        id,
        latestReports(respiratoryRows(respiratory, id, true)),
        {
          artifact: flu,
          retrievedOn: "2026-12-15",
          source: {
            id: "who-flunet-" + id,
            publisher: "World Health Organization",
            landingUrl: "https://www.who.int/tools/flunet",
            attribution:
              "WHO FluNet and reporting countries, retrieved December 15, 2026. " +
              (id === "rsv"
                ? "Outbreak Tracker calculated RSV positivity."
                : "Original detection counts."),
            license: {
              id: "REVIEW-PENDING",
              url: "https://www.who.int/tools/flunet",
            },
          },
        },
        codes,
      ),
    ),
  ];
}
