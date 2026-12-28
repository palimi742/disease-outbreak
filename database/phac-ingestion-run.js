import process from "node:process";
import fs from "node:fs/promises";
import postgres from "postgres";
import { digest } from "./import.js";
import { initPhacArchive, syncPhacArchive } from "./phac-ingestion.js";
import {
  candidateManifest,
  rebuildStagedCandidate,
} from "../scripts/snapshots/read-validated-phac-measles.js";

let db;
try {
  const [task, id] = process.argv.slice(2);
  if (
    !["init", "sync"].includes(task) ||
    (task === "sync" && !/^[a-f0-9]{64}$/.test(id ?? ""))
  )
    throw new Error("Expected init or sync <validated candidate ID>");
  const url = process.env.PHAC_INGESTION_DATABASE_URL;
  if (!url)
    throw new Error("Set the dedicated local PHAC_INGESTION_DATABASE_URL");
  const parsed = new URL(url);
  if (
    !["postgres:", "postgresql:"].includes(parsed.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) ||
    parsed.search ||
    parsed.hash
  )
    throw new Error(
      "Private PHAC ingestion requires a local loopback connection without URL options",
    );
  const input = await rebuildStagedCandidate();
  if (task === "sync") {
    const manifest = candidateManifest(
      input.candidate,
      input.metadata,
      input.matchesPinnedRelease,
    );
    if (digest(manifest) !== id)
      throw new Error("Candidate ID does not match latest validated source");
    const dir = new URL(
      "../data/raw/phac/measles/downloads/validated/" + id + "/",
      import.meta.url,
    );
    const read = async (path) =>
      JSON.parse(await fs.readFile(new URL(path, dir), "utf8"));
    if (
      digest(await read("LOCAL-ONLY.json")) !== id ||
      digest(await read("phac-bundle.json")) !== manifest.bundleDigest
    )
      throw new Error("Stored candidate manifest or bundle differs");
    for (const [path, hash] of Object.entries(
      manifest.candidateResourceDigests,
    ))
      if (digest(await read("maps/" + path)) !== hash)
        throw new Error("Stored candidate resource differs: " + path);
  }
  db = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
  console.log(
    task === "init"
      ? await initPhacArchive(db, input)
      : await syncPhacArchive(db, input),
  );
} catch (error) {
  // PostgreSQL errors can contain field values; keep driver details private.
  console.error(
    error.name === "PostgresError"
      ? "Private ingestion database operation failed; inspect locally."
      : error.message,
  );
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 5 });
}
