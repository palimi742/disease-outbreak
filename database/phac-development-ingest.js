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
} from "../scripts/verification/phac-monitor.js";

let db;
try {
  const [task, id] = process.argv.slice(2);
  if (
    !["check", "sync"].includes(task) ||
    (task === "sync" && !/^[a-f0-9]{64}$/.test(id ?? ""))
  )
    throw new Error("Expected check or sync with validated candidate ID");
  const url = developmentIngestionUrl(
    process.env.PHAC_DEVELOPMENT_INGESTION_URL,
  );
  db = postgres(url.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
    debug: false,
  });
  const verified = await db.begin("read only", verifyDevelopmentIngestion);
  if (task === "check") console.log(verified);
  else {
    const input = await rebuildStagedCandidate();
    await verifyStoredPhacCandidate(input, id);
    const result = await syncPhacArchive(db, input);
    logOperation("sync", result, input.metadata);
    console.log({ ...result, publicPublicationPerformed: false });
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
