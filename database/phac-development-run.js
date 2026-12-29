import process from "node:process";
import fs from "node:fs/promises";
import postgres from "postgres";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
import {
  initPhacDevelopment,
  grantPhacDevelopmentWriters,
} from "./phac-development-publication.js";

import { developmentOwnerUrl } from "./phac-development-target.js";
let db;
try {
  const direct = developmentOwnerUrl(process.env.DATABASE_URL_UNPOOLED);
  const [task, confirmedHost] = process.argv.slice(2);
  if (task !== "init" || confirmedHost !== direct.hostname)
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
} catch (error) {
  // Never print arbitrary connection or database error text.
  console.error(
    "Development bootstrap stopped; verify the branch, permissions and pinned baseline before retrying.",
    error.code ? String(error.code).replace(/[^a-zA-Z0-9_]/g, "") : "",
  );
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 5 });
}
