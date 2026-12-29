import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import {
  digest,
  importTransaction,
  loadBundle,
  migrate,
  resourceDigests,
  seedRegistry,
} from "./import.js";
import {
  filenames,
  phacArtifactDigest,
  phacSourceBase,
  inspectPhacFiles,
} from "../scripts/retrieve/phac-measles.js";
import { candidateManifest } from "../scripts/snapshots/read-validated-phac-measles.js";
import { buildStagedPhacMeasles } from "../scripts/snapshots/build-staged-phac-measles.js";

export const privateSchema = "phac_ingestion_dev";
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};
const same = (a, b) => digest(a) === digest(b);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function validateSchema(schema, publishedSchema) {
  check(
    (schema === privateSchema || /^test_[a-f0-9]{32}$/.test(schema)) &&
      schema !== publishedSchema &&
      (publishedSchema === "public" ||
        /^test_[a-f0-9]{32}$/.test(publishedSchema)),
    "Unsafe ingestion schema",
  );
}

function pinnedIdentity(pinned) {
  return phacArtifactDigest(
    Object.fromEntries(
      filenames.map((name) => [
        name,
        pinned.artifacts.find((a) => a.url.endsWith("/" + name)),
      ]),
    ),
  );
}

function verifyPinnedFiles(rawFiles, pinned, expectedSource) {
  check(
    rawFiles && same(Object.keys(rawFiles).sort(), [...filenames].sort()),
    "Incomplete pinned originals",
  );
  const decoded = {};
  for (const name of filenames) {
    const matches = pinned.artifacts.filter(
      (a) => a.url === phacSourceBase + name,
    );
    const encoded = rawFiles[name];
    check(
      matches.length === 1 && typeof encoded === "string",
      "Invalid pinned artifact",
    );
    const bytes = Buffer.from(encoded, "base64");
    check(
      bytes.length > 0 &&
        bytes.toString("base64") === encoded &&
        bytes.length === matches[0].bytes &&
        sha256(bytes) === matches[0].sha256,
      "Pinned artifact mismatch: " + name,
    );
    decoded[name] = bytes;
  }
  check(
    pinnedIdentity(pinned) === expectedSource,
    "Pinned source identity mismatch",
  );
  return decoded;
}

// One-time owner operation. Only an empty original-file field on the exact
// initial release is eligible. Operational writer permissions stay unchanged.
export async function backfillPinnedPhacFiles(
  db,
  { baseline, pinned, files },
  { schema = privateSchema } = {},
) {
  validateSchema(schema, "public");
  const resources = resourceDigests(baseline.files);
  const anchor = digest(resources);
  const source = pinnedIdentity(pinned);
  check(
    Object.keys(resources).length === 110 &&
      filenames.every((name) => Buffer.isBuffer(files[name])),
    "Incomplete pinned input",
  );
  const encoded = Object.fromEntries(
    filenames.map((name) => [name, files[name].toString("base64")]),
  );
  verifyPinnedFiles(encoded, pinned, source);
  return importTransaction(db, schema, async (sql) => {
    const [row] =
      await sql`SELECT source_digest,source_update,data_as_of,manifest,resources,raw_files
      FROM accepted_releases WHERE id=${anchor} AND baseline_digest=${anchor} FOR UPDATE`;
    check(
      row &&
        row.source_digest === source &&
        row.source_update === pinned.sourceUpdate &&
        row.data_as_of === pinned.sourceDataAsOf &&
        same(row.manifest, pinned) &&
        same(row.resources, resources),
      "Pinned archive baseline mismatch",
    );
    const empty = same(row.raw_files, {});
    if (empty) {
      const written =
        await sql`UPDATE accepted_releases SET raw_files=${sql.json(encoded)}
        WHERE id=${anchor} AND baseline_digest=${anchor} AND raw_files='{}'::jsonb RETURNING id`;
      check(written.length === 1, "Pinned archive write rejected");
    }
    const [saved] =
      await sql`SELECT raw_files FROM accepted_releases WHERE id=${anchor}`;
    const recovered = verifyPinnedFiles(saved?.raw_files, pinned, source);
    check(
      filenames.every((name) => files[name].equals(recovered[name])),
      "Pinned recovery mismatch",
    );
    return {
      status: empty ? "archived" : "unchanged",
      verifiedFiles: filenames.length,
      verifiedBytes: filenames.reduce(
        (sum, name) => sum + recovered[name].length,
        0,
      ),
      publicPublicationPerformed: false,
    };
  });
}

async function lockBaseline(sql, publishedSchema, expected) {
  // The ordinary importer uses the same transaction lock.
  const rows =
    await sql`SELECT path,payload FROM ${sql(publishedSchema + ".map_snapshots")}`;
  check(
    same(
      resourceDigests(Object.fromEntries(rows.map((r) => [r.path, r.payload]))),
      expected,
    ),
    "Published database baseline differs; stop for manual review",
  );
}

async function storeRelease(sql, record, files, prior = {}) {
  const resources = resourceDigests(files);
  const changed = Object.entries(resources)
    .filter(([path, hash]) => prior[path] !== hash)
    .map(([path, hash]) => ({ digest: hash, payload: files[path] }));
  if (changed.length)
    await sql`INSERT INTO archived_payloads (digest,payload)
      SELECT v->>'digest',v->'payload' FROM jsonb_array_elements(${sql.json(changed)}::jsonb) v
      ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO accepted_releases (id,source_digest,source_update,data_as_of,baseline_digest,resources,manifest,bundle,raw_files)
    VALUES (${record.id},${record.sourceDigest},${record.sourceUpdate},${record.dataAsOf},${record.baselineDigest},
    ${sql.json(resources)},${sql.json(record.manifest)},${sql.json(record.bundle)},${sql.json(record.rawFiles)})`;
}

async function latestRelease(sql) {
  const [latest] =
    await sql`SELECT id,source_digest,source_update,data_as_of,baseline_digest,resources FROM accepted_releases ORDER BY source_update DESC LIMIT 1`;
  check(latest, "Private archive not initialized");
  return latest;
}

export async function initPhacArchive(
  db,
  { baseline, pinned },
  { schema = privateSchema, publishedSchema = "public" } = {},
) {
  validateSchema(schema, publishedSchema);
  const resources = resourceDigests(baseline.files);
  const id = digest(resources);
  return importTransaction(db, undefined, async (sql) => {
    await lockBaseline(sql, publishedSchema, resources);
    await sql`CREATE SCHEMA IF NOT EXISTS ${sql(schema)}`;
    await sql`REVOKE ALL ON SCHEMA ${sql(schema)} FROM PUBLIC`;
    await sql`SET LOCAL search_path TO ${sql(schema)}`;
    await migrate(sql);
    await sql`CREATE TABLE IF NOT EXISTS archived_payloads (digest text PRIMARY KEY, payload jsonb NOT NULL)`;
    await sql`CREATE TABLE IF NOT EXISTS accepted_releases (
      id text PRIMARY KEY, source_digest text UNIQUE NOT NULL, source_update text UNIQUE NOT NULL,
      data_as_of text NOT NULL, baseline_digest text NOT NULL, resources jsonb NOT NULL,
      manifest jsonb NOT NULL, bundle jsonb NOT NULL, raw_files jsonb NOT NULL,
      accepted_at timestamptz NOT NULL DEFAULT now()
    )`;
    const [existing] =
      await sql`SELECT baseline_digest FROM accepted_releases LIMIT 1`;
    if (existing) {
      check(
        existing.baseline_digest === id,
        "Archive anchor differs; review required",
      );
      return { status: "already_initialized", baselineDigest: id };
    }
    await seedRegistry(sql);
    const bundle = baseline.bundles.at(-1);
    check(
      bundle.datasets[0].id === pinned.datasetId &&
        bundle.datasets[0].localOnly === false,
      "Unexpected pinned PHAC bundle",
    );
    const inserted = await loadBundle(sql, bundle);
    await storeRelease(
      sql,
      {
        id,
        sourceDigest: pinnedIdentity(pinned),
        sourceUpdate: pinned.sourceUpdate,
        dataAsOf: pinned.sourceDataAsOf,
        baselineDigest: id,
        manifest: pinned,
        bundle,
        rawFiles: {},
      },
      baseline.files,
    );
    return {
      status: "initialized",
      baselineDigest: id,
      inserted,
      snapshots: Object.keys(resources).length,
    };
  });
}

// A fresh runner has a new first-local-retrieval timestamp even when all
// official bytes match. Rebuild with the durable first-acceptance metadata
// rather than treating that timestamp difference as an observation revision.
function verifyFreshReplay(input, latest, accepted, rawFiles, manifest) {
  const { metadata, files, geometry, baseline, usBaseline } = input;
  const original = accepted?.manifest?.metadata;
  const reject =
    "Same source bytes have a different validated candidate; review required";
  check(
    original &&
      geometry &&
      usBaseline &&
      typeof original.retrievedAt === "string" &&
      latest.source_update === metadata.sourceUpdate &&
      latest.data_as_of === metadata.sourceDataAsOf &&
      digest(accepted.manifest) === latest.id &&
      same(accepted.manifest.candidateResourceDigests, latest.resources) &&
      digest(accepted.bundle) === accepted.manifest.bundleDigest &&
      same(accepted.raw_files, rawFiles) &&
      original.retrievedAt <= metadata.retrievedAt &&
      original.retrievedOn === original.retrievedAt.slice(0, 10) &&
      metadata.source.attribution.endsWith(
        "retrieved " + metadata.retrievedOn + " UTC.",
      ),
    reject,
  );
  const restored = {
    ...metadata,
    retrievedAt: original.retrievedAt,
    retrievedOn: original.retrievedOn,
    source: {
      ...metadata.source,
      attribution: metadata.source.attribution.replace(
        /retrieved \d{4}-\d{2}-\d{2} UTC\.$/,
        "retrieved " + original.retrievedOn + " UTC.",
      ),
    },
  };
  check(same(restored, original), reject);
  const { raw } = inspectPhacFiles(files);
  const build = (metadata) =>
    buildStagedPhacMeasles({ raw, metadata, geometry, baseline, usBaseline });
  // Reject changes to the candidate or adapter; only the acquisition timestamp
  // and its two provenance representations are allowed to differ.
  const fresh = build(metadata);
  check(same(candidateManifest(fresh, metadata, false), manifest), reject);
  const prior = build(restored);
  check(
    digest(candidateManifest(prior, restored, false)) === latest.id &&
      same(prior.candidateResourceDigests, latest.resources),
    reject,
  );
}

export async function syncPhacArchive(
  db,
  input,
  { schema = privateSchema, publishedSchema = "public" } = {},
) {
  validateSchema(schema, publishedSchema);
  const { candidate, metadata, matchesPinnedRelease, files, pinned, baseline } =
    input;
  const manifest = candidateManifest(candidate, metadata, matchesPinnedRelease);
  const id = digest(manifest);
  const anchor = resourceDigests(baseline.files);
  const resources = resourceDigests(candidate.files);
  check(
    same(candidate.baselineResourceDigests, anchor) &&
      same(candidate.candidateResourceDigests, resources) &&
      Object.keys(anchor).length === 110 &&
      same(Object.keys(anchor).sort(), Object.keys(resources).sort()) &&
      Object.keys(anchor).every(
        (path) =>
          ["measles.json", "measles-details.json"].includes(path) ||
          anchor[path] === resources[path],
      ) &&
      candidate.bundle.datasets.length === 1 &&
      candidate.bundle.datasets[0].id === pinned.datasetId &&
      candidate.bundle.datasets[0].localOnly === true &&
      metadata.reuseReview.publicRedistributionCleared === false &&
      candidate.bundle.runs[0].artifactSetDigest === metadata.contentDigest,
    "Candidate scope or baseline mismatch",
  );
  const rawFiles = {};
  const artifacts = {};
  for (const name of filenames) {
    const bytes = files[name];
    const artifact = metadata.artifacts.find((a) => a.url.endsWith("/" + name));
    check(
      bytes &&
        artifact &&
        bytes.length === artifact.bytes &&
        sha256(bytes) === artifact.sha256,
      "Raw artifact mismatch: " + name,
    );
    rawFiles[name] = bytes.toString("base64");
    artifacts[name] = artifact;
  }
  check(
    phacArtifactDigest(artifacts) === metadata.contentDigest &&
      matchesPinnedRelease ===
        (metadata.contentDigest === pinnedIdentity(pinned)),
    "Source identity mismatch",
  );
  return importTransaction(db, schema, async (sql) => {
    await lockBaseline(sql, publishedSchema, anchor);
    const latest = await latestRelease(sql);
    check(
      latest.baseline_digest === digest(anchor),
      "Private archive anchor differs; review required",
    );
    if (latest.source_digest === metadata.contentDigest) {
      // The pinned release was already imported; do not create a duplicate run.
      if (!matchesPinnedRelease) {
        if (latest.id !== id || !same(latest.resources, resources)) {
          const [accepted] =
            await sql`SELECT manifest,bundle,raw_files FROM accepted_releases WHERE id=${latest.id}`;
          verifyFreshReplay(input, latest, accepted, rawFiles, manifest);
        }
      }
      return {
        status: "unchanged",
        id: latest.id,
        inserted: 0,
        snapshots: 110,
      };
    }
    check(
      !matchesPinnedRelease &&
        metadata.sourceUpdate > latest.source_update &&
        metadata.sourceDataAsOf >= latest.data_as_of,
      "Stale, regressing or same-marker source release; review required",
    );
    const inserted = await loadBundle(sql, candidate.bundle);
    check(inserted === 13, "Expected 13 new regional observations");
    await storeRelease(
      sql,
      {
        id,
        sourceDigest: metadata.contentDigest,
        sourceUpdate: metadata.sourceUpdate,
        dataAsOf: metadata.sourceDataAsOf,
        baselineDigest: digest(anchor),
        manifest,
        bundle: candidate.bundle,
        rawFiles,
      },
      candidate.files,
      latest.resources,
    );
    return {
      status: "accepted_private",
      id,
      inserted,
      snapshots: 110,
      change:
        metadata.sourceDataAsOf === latest.data_as_of
          ? "revision"
          : "new_period",
    };
  });
}

// Reconstruct an immutable complete release without the tracked snapshot tree.
export async function recoverPhacRelease(
  db,
  id,
  { schema = privateSchema } = {},
) {
  validateSchema(schema, "public");
  return importTransaction(db, schema, async (sql) => {
    const [release] = await sql`SELECT * FROM accepted_releases WHERE id=${id}`;
    check(release, "Unknown archived release");
    const payloads = new Map(
      (
        await sql`SELECT digest,payload FROM archived_payloads
        WHERE digest IN ${sql(Object.values(release.resources))}`
      ).map((row) => [row.digest, row.payload]),
    );
    const files = {};
    for (const [path, hash] of Object.entries(release.resources)) {
      const payload = payloads.get(hash);
      check(
        payload !== undefined && digest(payload) === hash,
        "Archived payload missing or corrupt: " + path,
      );
      files[path] = payload;
    }
    check(Object.keys(files).length === 110, "Incomplete archived release");
    check(
      release.id ===
        (release.id === release.baseline_digest
          ? digest(release.resources)
          : digest(release.manifest)),
      "Archived release identity mismatch",
    );
    if (
      release.id === release.baseline_digest &&
      !same(release.raw_files, {})
    ) {
      verifyPinnedFiles(
        release.raw_files,
        release.manifest,
        release.source_digest,
      );
    }
    if (release.id !== release.baseline_digest) {
      check(
        same(release.resources, release.manifest.candidateResourceDigests) &&
          digest(release.bundle) === release.manifest.bundleDigest,
        "Archived manifest mismatch",
      );
      const artifacts = {};
      for (const name of filenames) {
        const artifact = release.manifest.metadata.artifacts.find((a) =>
          a.url.endsWith("/" + name),
        );
        const bytes = Buffer.from(release.raw_files[name] ?? "", "base64");
        check(
          artifact &&
            bytes.length === artifact.bytes &&
            sha256(bytes) === artifact.sha256,
          "Archived source artifact missing or corrupt: " + name,
        );
        artifacts[name] = artifact;
      }
      check(
        phacArtifactDigest(artifacts) === release.source_digest,
        "Archived source digest mismatch",
      );
    }
    return { release, files };
  });
}
