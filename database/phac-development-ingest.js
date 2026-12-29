import process from "node:process";
import postgres from "postgres";
import { developmentIngestionUrl } from "./phac-development-target.js";
import { verifyDevelopmentIngestion } from "./phac-development-credentials.js";
import { syncPhacArchive } from "./phac-ingestion.js";
import {
  rebuildStagedCandidate,
  verifyStoredPhacCandidate,
} from "../scripts/snapshots/read-validated-phac-measles.js";
import {
  failureReport,
  logOperation,
  writeIngestionSummary,
} from "../scripts/verification/phac-monitor.js";

let db;
try {
  const [task, id] = process.argv.slice(2);
  if (
    !["check", "sync", "sync-staged"].includes(task) ||
    (task !== "sync" && id !== undefined) ||
    process.argv.length > 4 ||
    (task === "sync" && !/^[a-f0-9]{64}$/.test(id ?? ""))
  )
    throw new Error(
      "Expected check, sync with validated candidate ID, or sync-staged",
    );
  const url = developmentIngestionUrl(
    process.env.PHAC_DEVELOPMENT_INGESTION_URL,
  );
  // Rebuild and validate before waking Neon or entering a transaction.
  const input = task === "check" ? null : await rebuildStagedCandidate();
  if (task === "sync") await verifyStoredPhacCandidate(input, id);
  db = postgres(url.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
    debug: false,
  });
  const verified = await db.begin("read only", verifyDevelopmentIngestion);
  if (task === "check") console.log(verified);
  else {
    const result = await syncPhacArchive(db, input);
    logOperation("sync", result, input.metadata);
    console.log({ ...result, publicPublicationPerformed: false });
    if (task === "sync-staged") {
      try {
        await writeIngestionSummary(result, input.metadata);
      } catch {
        console.warn(
          "Private archive result already logged; unable to write workflow summary.",
        );
      }
    }
  }
} catch (error) {
  console.error(
    JSON.stringify({
      ...failureReport("development-ingestion", error),
      sqlstate: /^[0-9A-Z]{5}$/.test(error?.code ?? "") ? error.code : null,
      verificationStep: [
        "login-identity",
        "role-audit",
        "public-baseline",
        "private-archive",
      ].includes(error?.verificationStep)
        ? error.verificationStep
        : null,
    }),
  );
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 5 });
}
