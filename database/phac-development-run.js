import process from "node:process";
import fs from "node:fs/promises";
import postgres from "postgres";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
import {
  initPhacDevelopment,
  grantPhacDevelopmentWriters,
} from "./phac-development-publication.js";

import { filenames } from "../scripts/retrieve/phac-measles.js";
import { backfillPinnedPhacFiles } from "./phac-ingestion.js";
import { developmentOwnerUrl } from "./phac-development-target.js";
let db;
try {
  const direct = developmentOwnerUrl(process.env.DATABASE_URL_UNPOOLED);
  const [task, confirmedHost] = process.argv.slice(2);
  if (!["init", "backfill"].includes(task) || confirmedHost !== direct.hostname)
    throw new Error("Confirm the reviewed Neon development direct hostname");
  const baseline = buildSnapshots();
  const pinned = JSON.parse(
    await fs.readFile(
      new URL("../data/raw/phac/measles/provenance.json", import.meta.url),
      "utf8",
    ),
  );
  db = postgres(direct.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
  });
  if (task === "backfill") {
    const files = {};
    for (const name of filenames) {
      files[name] = await fs.readFile(
        new URL(
          "../data/raw/phac/measles/downloads/2026-12-24/" + name,
          import.meta.url,
        ),
      );
    }
    const audit = await fs.readFile(
      new URL("./verify-phac-development.sql", import.meta.url),
      "utf8",
    );
    const roles = await db.begin("read only", (sql) => sql.unsafe(audit));
    const checks = [
      "role_ok",
      "public_ok",
      "archive_ok",
      "ledger_ok",
      "isolation_ok",
    ];
    if (
      roles.length !== 3 ||
      roles.some((row) => checks.some((key) => row[key] !== true))
    )
      throw new Error("Development role verification failed");
    console.log(await backfillPinnedPhacFiles(db, { baseline, pinned, files }));
  } else {
    const result = await initPhacDevelopment(db, { baseline, pinned });
    await grantPhacDevelopmentWriters(db, {
      archiveWriter: "phac_ingestion_writer",
      publicationWriter: "phac_publication_writer",
    });
    console.log({
      ...result,
      writers: "no_login",
      publicPublicationPerformed: false,
    });
  }
} catch (error) {
  // Never print arbitrary connection or database error text.
  console.error(
    "Development operation stopped. Check the branch, permissions, pinned baseline and local originals.",
    error.code ? String(error.code).replace(/[^a-zA-Z0-9_]/g, "") : "",
  );
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 5 });
}
