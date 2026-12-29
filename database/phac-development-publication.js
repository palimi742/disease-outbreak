import { digest, importTransaction, resourceDigests } from "./import.js";
import { initPhacArchive, privateSchema } from "./phac-ingestion.js";

export const publicationSchema = "phac_publication_dev";
const pair = ["measles.json", "measles-details.json"];
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};
const equal = (a, b) => digest(a) === digest(b);
const testName = (name) => /^test_[a-f0-9]{32}$/.test(name);
const identity = (id) => /^[a-f0-9]{64}$/.test(id);
const validate = (schema, archiveSchema, publishedSchema) => {
  check(
    new Set([schema, archiveSchema, publishedSchema]).size === 3 &&
      ((schema === publicationSchema &&
        archiveSchema === privateSchema &&
        publishedSchema === "public") ||
        [schema, archiveSchema, publishedSchema].every(testName)),
    "Unsafe development publication schemas",
  );
};
const snapshotHashes = async (sql) =>
  resourceDigests(
    Object.fromEntries(
      (await sql`SELECT path,payload FROM map_snapshots`).map(
        ({ path, payload }) => [path, payload],
      ),
    ),
  );
const latestRelease = async (sql) => {
  const [row] =
    await sql`SELECT id,candidate_id,source_digest,source_update,data_as_of,baseline_digest,resource_digests
    FROM reviewed_releases ORDER BY source_update DESC LIMIT 1`;
  check(row, "Development publication not initialized");
  return row;
};

// Read the selected development release without granting access to raw evidence
// or public snapshots. The caller supplies a read-only transaction for checks.
export async function inspectDevelopmentPublication(
  sql,
  schema = publicationSchema,
) {
  check(
    schema === publicationSchema || testName(schema),
    "Unsafe development publication schema",
  );
  await sql`SET LOCAL search_path TO ${sql(schema)}`;
  const current = await latestRelease(sql);
  const resources = await snapshotHashes(sql);
  check(
    identity(current.id) &&
      identity(current.candidate_id) &&
      identity(current.baseline_digest) &&
      Object.keys(resources).length === 110 &&
      pair.every((p) => resources[p]) &&
      equal(resources, current.resource_digests),
    "Development publication integrity mismatch",
  );
  const [accepted] = await sql`SELECT id FROM accepted_candidate_metadata
    WHERE id=${current.candidate_id} AND source_digest=${current.source_digest}
      AND source_update=${current.source_update} AND data_as_of=${current.data_as_of}
      AND baseline_digest=${current.baseline_digest}`;
  check(accepted, "Selected release is not linked to the accepted archive");
  return {
    status: "verified",
    releaseId: current.id,
    candidateId: current.candidate_id,
    sourceDigest: current.source_digest,
    baselineDigest: current.baseline_digest,
    snapshots: 110,
    sourceUpdate: current.source_update,
    sourceDataAsOf: current.data_as_of,
    publicPublicationPerformed: false,
  };
}

// Owner-only initialization. The private ingestion archive is initialized
// separately but idempotently; no published table is modified.
export async function initPhacDevelopment(
  db,
  input,
  {
    schema = publicationSchema,
    archiveSchema = privateSchema,
    publishedSchema = "public",
  } = {},
) {
  validate(schema, archiveSchema, publishedSchema);
  const { baseline } = input;
  const resources = resourceDigests(baseline.files);
  const anchor = digest(resources);
  check(
    Object.keys(resources).length === 110 && pair.every((p) => resources[p]),
    "Incomplete development baseline",
  );
  await initPhacArchive(db, input, { schema: archiveSchema, publishedSchema });
  return importTransaction(db, undefined, async (sql) => {
    const accepted = sql(archiveSchema + ".accepted_releases");
    const payloads = sql(archiveSchema + ".archived_payloads");
    const [pinned] =
      await sql`SELECT id,source_digest,source_update,data_as_of,resources,bundle
        FROM ${accepted} WHERE id=${anchor} AND baseline_digest=${anchor}`;
    check(
      pinned && equal(pinned.resources, resources),
      "Invalid archive baseline",
    );
    await sql`CREATE SCHEMA IF NOT EXISTS ${sql(schema)}`;
    await sql`REVOKE ALL ON SCHEMA ${sql(schema)} FROM PUBLIC`;
    await sql`SET LOCAL search_path TO ${sql(schema)}`;
    await sql`CREATE TABLE IF NOT EXISTS reviewed_releases (
      id text PRIMARY KEY, candidate_id text UNIQUE NOT NULL,
      source_digest text UNIQUE NOT NULL, source_update text UNIQUE NOT NULL,
      data_as_of text NOT NULL, baseline_digest text NOT NULL,
      parent_id text UNIQUE REFERENCES reviewed_releases(id),
      resource_digests jsonb NOT NULL, manifest jsonb NOT NULL,
      bundle jsonb NOT NULL, measles_map jsonb NOT NULL, measles_details jsonb NOT NULL,
      accepted_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE OR REPLACE VIEW accepted_candidate_metadata AS
      SELECT id,source_digest,source_update,data_as_of,baseline_digest
      FROM ${accepted}`;
    // The other 108 payloads are shared with the archive. Both Measles
    // resources come from the same latest immutable release.
    await sql`CREATE OR REPLACE VIEW map_snapshots AS
      WITH latest AS (SELECT * FROM reviewed_releases ORDER BY source_update DESC LIMIT 1)
      SELECT r.path,p.payload FROM ${accepted} a
      CROSS JOIN LATERAL jsonb_each_text(a.resources) r(path,hash)
      JOIN ${payloads} p ON p.digest=r.hash
      JOIN latest l ON a.id=l.baseline_digest
      WHERE r.path NOT IN ('measles.json','measles-details.json')
      UNION ALL SELECT 'measles.json',measles_map FROM latest
      UNION ALL SELECT 'measles-details.json',measles_details FROM latest`;
    const [existing] =
      await sql`SELECT id FROM reviewed_releases WHERE parent_id IS NULL`;
    if (!existing) {
      await sql`INSERT INTO reviewed_releases
        (id,candidate_id,source_digest,source_update,data_as_of,baseline_digest,resource_digests,manifest,bundle,measles_map,measles_details)
        VALUES (${anchor},${anchor},${pinned.source_digest},${pinned.source_update},${pinned.data_as_of},${anchor},
          ${sql.json(resources)},${sql.json({ status: "pinned_public_baseline", baselineDigest: anchor })},
          ${sql.json(pinned.bundle)},${sql.json(baseline.files[pair[0]])},${sql.json(baseline.files[pair[1]])})`;
    } else
      check(existing.id === anchor, "Development publication anchor differs");
    const current = await latestRelease(sql);
    check(
      current.baseline_digest === anchor &&
        equal(await snapshotHashes(sql), current.resource_digests),
      "Development publication verification failed",
    );
    return {
      status: existing ? "already_initialized" : "initialized",
      baselineDigest: anchor,
      releaseId: current.id,
      snapshots: 110,
    };
  });
}

// Grants deliberately exclude DDL, deletion and any public table writes.
// Only the archive writer sees original files. The publication writer can
// append selected releases, but is trusted to use the validated builder.
export async function grantPhacDevelopmentWriters(
  db,
  {
    archiveWriter,
    publicationWriter,
    schema = publicationSchema,
    archiveSchema = privateSchema,
    publishedSchema = "public",
  },
) {
  validate(schema, archiveSchema, publishedSchema);
  check(
    archiveWriter !== publicationWriter &&
      (schema === publicationSchema
        ? archiveWriter === "phac_ingestion_writer" &&
          publicationWriter === "phac_publication_writer"
        : testName(archiveWriter) && testName(publicationWriter)),
    "Unsafe development writer roles",
  );
  return importTransaction(db, undefined, async (sql) => {
    for (const role of [archiveWriter, publicationWriter]) {
      const [existing] =
        await sql`SELECT rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolreplication, rolbypassrls,
        EXISTS (SELECT 1 FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member <> current_user::regrole::oid)) AS has_memberships
        FROM pg_roles r WHERE rolname=${role}`;
      if (!existing) {
        await sql`CREATE ROLE ${sql(role)} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`;
      } else {
        check(
          Object.values(existing).every((v) => v === false),
          "Existing writer role requires manual review",
        );
      }
    }
    if (schema === publicationSchema) {
      const [api] =
        await sql`SELECT has_schema_privilege('tracker_api',${schema},'USAGE,CREATE')
        OR has_schema_privilege('tracker_api',${archiveSchema},'USAGE,CREATE') AS private_access`;
      check(!api.private_access, "API has private schema access");
    }
    const archive = sql(archiveWriter);
    const publisher = sql(publicationWriter);
    await sql`GRANT USAGE ON SCHEMA ${sql(publishedSchema)}, ${sql(archiveSchema)} TO ${archive}`;
    await sql`GRANT SELECT ON ${sql(publishedSchema + ".map_snapshots")} TO ${archive}`;
    await sql`GRANT SELECT ON ALL TABLES IN SCHEMA ${sql(archiveSchema)} TO ${archive}`;
    for (const table of [
      "sources",
      "datasets",
      "dataset_metrics",
      "locations",
      "definitions",
      "series",
      "ingestion_runs",
      "observation_revisions",
      "archived_payloads",
      "accepted_releases",
    ]) {
      await sql`GRANT INSERT ON ${sql(archiveSchema + "." + table)} TO ${archive}`;
    }
    for (const table of ["sources", "datasets", "locations"]) {
      await sql`GRANT UPDATE ON ${sql(archiveSchema + "." + table)} TO ${archive}`;
    }
    await sql`GRANT USAGE ON SCHEMA ${sql(schema)} TO ${publisher}`;
    await sql`GRANT SELECT ON ${sql(schema + ".reviewed_releases")}, ${sql(schema + ".map_snapshots")}, ${sql(schema + ".accepted_candidate_metadata")} TO ${publisher}`;
    await sql`GRANT INSERT ON ${sql(schema + ".reviewed_releases")} TO ${publisher}`;
    for (const role of [archiveWriter, publicationWriter]) {
      const other = role === archiveWriter ? schema : archiveSchema;
      const [rights] = await sql`SELECT
        has_schema_privilege(${role},${other},'USAGE,CREATE') OR
        has_schema_privilege(${role},${publishedSchema},'CREATE') OR
        has_table_privilege(${role},${publishedSchema + ".map_snapshots"},'INSERT,UPDATE,DELETE,TRUNCATE') OR
        has_any_column_privilege(${role},${publishedSchema + ".map_snapshots"},'INSERT,UPDATE') OR
        has_table_privilege(${role},${schema + ".reviewed_releases"},'UPDATE,DELETE,TRUNCATE') OR
        has_table_privilege(${role},${archiveSchema + ".accepted_releases"},'UPDATE,DELETE,TRUNCATE')
        AS excessive`;
      check(!rights.excessive, "Excessive development writer access");
    }
  });
}

export async function appendReviewedPhacRelease(
  db,
  { release, expectedReleaseId, schema = publicationSchema },
) {
  check(
    schema === publicationSchema || testName(schema),
    "Unsafe development publication schema",
  );
  const { id, manifest, bundle, files } = release;
  const resources = resourceDigests(files);
  check(
    identity(expectedReleaseId) &&
      identity(id) &&
      id === digest(manifest) &&
      manifest.schemaVersion === 1 &&
      manifest.review?.status ===
        "reviewed_noncommercial_release_preparation" &&
      manifest.review.scope === "phac-regional-ytd-aggregates-only" &&
      manifest.review.candidateId === manifest.candidateId &&
      digest(bundle) === manifest.bundleDigest &&
      equal(resources, manifest.resourceDigests) &&
      Object.keys(resources).length === 110 &&
      pair.every((p) => resources[p]) &&
      bundle.datasets.length === 1 &&
      bundle.datasets[0].localOnly === false &&
      bundle.observations.length === 13,
    "Invalid reviewed release identity",
  );
  return importTransaction(db, schema, async (sql) => {
    const current = await latestRelease(sql);
    const hashes = await snapshotHashes(sql);
    check(
      equal(hashes, current.resource_digests),
      "Current publication integrity mismatch",
    );
    if (current.id === id)
      return { status: "unchanged", releaseId: id, snapshots: 110 };
    check(
      current.id === expectedReleaseId,
      "Stale development publication parent",
    );
    check(
      current.baseline_digest === manifest.baselineDigest &&
        manifest.sourceUpdate > current.source_update &&
        manifest.sourceDataAsOf >= current.data_as_of &&
        Object.keys(hashes).length === 110 &&
        equal(Object.keys(hashes).sort(), Object.keys(resources).sort()) &&
        Object.keys(hashes).every(
          (p) => pair.includes(p) || hashes[p] === resources[p],
        ),
      "Review required: unrelated resources or reporting period changed",
    );
    const [accepted] = await sql`SELECT id FROM accepted_candidate_metadata
      WHERE id=${manifest.candidateId} AND source_digest=${manifest.sourceDigest}
        AND source_update=${manifest.sourceUpdate} AND data_as_of=${manifest.sourceDataAsOf}
        AND baseline_digest=${manifest.baselineDigest}`;
    check(accepted, "Reviewed candidate not accepted in private archive");
    // Both archive ingestion and publication hold the same transaction lock.
    // A newer accepted candidate invalidates a pending review before any write.
    const [newest] = await sql`SELECT id FROM accepted_candidate_metadata
      ORDER BY source_update DESC LIMIT 1`;
    check(
      newest?.id === manifest.candidateId,
      "Newer accepted candidate requires review",
    );
    await sql`INSERT INTO reviewed_releases
      (id,candidate_id,source_digest,source_update,data_as_of,baseline_digest,parent_id,resource_digests,manifest,bundle,measles_map,measles_details)
      VALUES (${id},${manifest.candidateId},${manifest.sourceDigest},${manifest.sourceUpdate},${manifest.sourceDataAsOf},${manifest.baselineDigest},
        ${current.id},${sql.json(resources)},${sql.json(manifest)},${sql.json(bundle)},${sql.json(files[pair[0]])},${sql.json(files[pair[1]])})`;
    check(
      (await latestRelease(sql)).id === id &&
        equal(await snapshotHashes(sql), resources),
      "Development publication verification failed",
    );
    return { status: "accepted_development", releaseId: id, snapshots: 110 };
  });
}
