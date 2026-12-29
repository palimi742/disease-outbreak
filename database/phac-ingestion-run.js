import {
  failureReport,
  logOperation,
} from "../scripts/verification/phac-monitor.js";
import process from "node:process";
import fs from "node:fs/promises";
import postgres from "postgres";
import { digest, resourceDigests } from "./import.js";
import {
  buildSnapshots,
  buildUsRegionalSnapshots,
  buildNationalSnapshots,
  buildBaselineSnapshots,
} from "../scripts/snapshots/build-snapshots.js";
import { initPhacArchive, syncPhacArchive } from "./phac-ingestion.js";
import {
  candidateManifest,
  rebuildStagedCandidate,
} from "../scripts/snapshots/read-validated-phac-measles.js";

// Inspect only the public resource set; no source retrieval, migrations, or writes.
async function inspectBaseline(db) {
  const rows = await db.begin(
    "read only",
    async (sql) => sql`SELECT path,payload FROM public.map_snapshots`,
  );
  const current = resourceDigests(
    Object.fromEntries(rows.map((r) => [r.path, r.payload])),
  );
  const expected = resourceDigests(buildSnapshots().files);
  const currentDigest = digest(current);
  const expectedDigest = digest(expected);
  const missing = Object.keys(expected)
    .filter((path) => !Object.hasOwn(current, path))
    .sort();
  const extra = Object.keys(current)
    .filter((path) => !Object.hasOwn(expected, path))
    .sort();
  const changed = Object.keys(expected)
    .filter(
      (path) =>
        Object.hasOwn(current, path) && current[path] !== expected[path],
    )
    .sort();
  let matchingRelease =
    currentDigest === expectedDigest ? "current PHAC release" : null;
  if (!matchingRelease) {
    for (const [name, build] of [
      ["CDC US regional release", buildUsRegionalSnapshots],
      ["WHO national Measles release", buildNationalSnapshots],
      ["pre-Measles release", buildBaselineSnapshots],
    ]) {
      if (digest(resourceDigests(build().files)) === currentDigest) {
        matchingRelease = name;
        break;
      }
    }
  }
  return {
    status: currentDigest === expectedDigest ? "matches" : "baseline_mismatch",
    currentCount: rows.length,
    expectedCount: Object.keys(expected).length,
    currentDigest,
    expectedDigest,
    matchingRelease,
    missing,
    extra,
    changed,
  };
}

let db;
try {
  const [task, id] = process.argv.slice(2);
  if (
    !["init", "sync", "inspect"].includes(task) ||
    (task === "sync" && !/^[a-f0-9]{64}$/.test(id ?? ""))
  )
    throw new Error("Expected inspect, init or sync <validated candidate ID>");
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
  if (task === "inspect") {
    db = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
    console.log(JSON.stringify(await inspectBaseline(db), null, 2));
  } else {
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
    const result =
      task === "init"
        ? await initPhacArchive(db, input)
        : await syncPhacArchive(db, input);
    logOperation(task, result, task === "init" ? input.pinned : input.metadata);
    console.log(result);
  }
} catch (error) {
  const operation = process.argv[2];
  console.error(
    JSON.stringify(
      failureReport(
        ["init", "sync", "inspect"].includes(operation)
          ? operation
          : "database",
        error,
      ),
    ),
  );
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 5 });
}
