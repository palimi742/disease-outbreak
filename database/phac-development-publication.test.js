import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import fs from "node:fs/promises";
import { connect } from "./connect.js";
import { publishPhacServing } from "./phac-serving.js";
import { sync, digest, resourceDigests } from "./import.js";
import {
  initPhacArchive,
  backfillPinnedPhacFiles,
  syncPhacArchive,
  recoverPhacRelease,
} from "./phac-ingestion.js";
import {
  initPhacDevelopment,
  grantPhacDevelopmentWriters,
  appendReviewedPhacRelease,
  inspectDevelopmentPublication,
} from "./phac-development-publication.js";
import {
  fixture,
  setup,
  pinned,
  geometry,
} from "../scripts/tests/sources/staged-phac-fixture.js";
import {
  buildSnapshots,
  buildUsRegionalSnapshots,
} from "../scripts/snapshots/build-snapshots.js";
import { buildStagedPhacMeasles } from "../scripts/snapshots/build-staged-phac-measles.js";
import { candidateManifest } from "../scripts/snapshots/read-validated-phac-measles.js";
import { buildReviewedPhacProjection } from "../scripts/snapshots/build-reviewed-phac-projection.js";
import { planPhacPromotion } from "./phac-promotion-plan.js";
import {
  buildArchivedReviewedRelease,
  planDevelopmentReview,
} from "./phac-development-review.js";

// Keep each fixture upload small so one large parameter does not have to
// traverse the remote connection at once. The complete fixture still commits
// atomically and the existing archive checks verify all 110 resource digests.
async function seedSnapshotFixture(t, db, schema, files) {
  assert.match(schema, /^test_[a-f0-9]{32}$/);
  const targetBytes = 1024 * 1024;
  const batches = [];
  let batch = [];
  let bytes = 2;
  for (const [path, payload] of Object.entries(files)) {
    const row = { path, payload };
    const rowBytes = Buffer.byteLength(JSON.stringify(row)) + 1;
    if (batch.length && bytes + rowBytes > targetBytes) {
      batches.push(batch);
      batch = [];
      bytes = 2;
    }
    batch.push(row);
    bytes += rowBytes;
  }
  if (batch.length) batches.push(batch);

  t.diagnostic("Fixture upload batches: " + batches.length);
  await db.begin(async (sql) => {
    const table = sql(schema + ".map_snapshots");
    await sql`CREATE SCHEMA ${sql(schema)}`;
    await sql`CREATE TABLE ${table} (path text PRIMARY KEY,payload jsonb NOT NULL)`;
    for (const [index, rows] of batches.entries()) {
      t.diagnostic(
        "Stage: upload fixture batch " + (index + 1) + "/" + batches.length,
      );
      await sql`INSERT INTO ${table}
      SELECT v->>'path',v->'payload' FROM jsonb_array_elements(${sql.json(rows)}::jsonb) v`;
    }
  });
}

test(
  "durable development archive and reviewed ledger isolate roles, replay, revisions and failures",
  { timeout: 300_000 },
  async (t) => {
    const name = () => "test_" + randomUUID().replaceAll("-", "");
    const db = connect();
    const schema = name(),
      archiveSchema = name(),
      publishedSchema = name();
    const archiveWriter = name(),
      publicationWriter = name(),
      apiReader = name();
    const serving = name(),
      storage = name(),
      writer = name();
    const options = { schema, archiveSchema, publishedSchema };
    const archiveOptions = { schema: archiveSchema, publishedSchema };
    const table = (s, n) => db(s + "." + n);
    // Report only test-generated identifiers, never the connection URL or payloads.
    t.diagnostic(
      "Temporary schemas: " +
        [schema, archiveSchema, publishedSchema].join(", "),
    );
    t.diagnostic(
      "Temporary roles: " +
        [archiveWriter, publicationWriter, apiReader].join(", "),
    );
    t.after(async () => {
      t.diagnostic("Cleanup: dropping temporary schemas and roles");
      try {
        for (const s of [
          serving,
          storage,
          schema,
          archiveSchema,
          publishedSchema,
        ])
          await db`DROP SCHEMA IF EXISTS ${db(s)} CASCADE`;
        for (const r of [writer, archiveWriter, publicationWriter, apiReader])
          await db`DROP ROLE IF EXISTS ${db(r)}`;
        t.diagnostic("Cleanup: confirmed");
      } finally {
        await db.end({ timeout: 5 });
      }
    });
    t.diagnostic("Stage: read-only connection preflight");
    await db.begin("read only", (sql) => sql`SELECT 1`);
    t.diagnostic("Stage: seed isolated snapshot fixture");
    const baseline = buildSnapshots();
    const anchor = digest(resourceDigests(baseline.files));
    await seedSnapshotFixture(t, db, publishedSchema, baseline.files);
    t.diagnostic("Stage: initialize and replay archive and ledger");
    const init = () => initPhacDevelopment(db, { baseline, pinned }, options);
    assert.equal((await init()).status, "initialized");
    assert.equal((await init()).status, "already_initialized");
    t.diagnostic("Stage: grant temporary writer roles");
    await grantPhacDevelopmentWriters(db, {
      ...options,
      archiveWriter,
      publicationWriter,
    });
    await grantPhacDevelopmentWriters(db, {
      ...options,
      archiveWriter,
      publicationWriter,
    });
    await db`GRANT ${db(archiveWriter)}, ${db(publicationWriter)} TO CURRENT_USER`;
    const as = (role) => ({
      begin: (options, work) => {
        // Mirror postgres.begin(work) and postgres.begin(options, work).
        if (typeof options === "function") {
          work = options;
          options = "";
        }
        return db.begin(options, async (sql) => {
          await sql`SET LOCAL ROLE ${sql(role)}`;
          return work(sql);
        });
      },
    });
    const archiver = as(archiveWriter),
      publisher = as(publicationWriter);
    const read = async (s) =>
      Object.fromEntries(
        (await db`SELECT path,payload FROM ${table(s, "map_snapshots")}`).map(
          ({ path, payload }) => [path, payload],
        ),
      );
    const count = async (s, n) =>
      (await db`SELECT count(*)::int AS n FROM ${table(s, n)}`)[0].n;
    const denied = (error) => error.code === "42501";

    t.diagnostic("Stage: audit temporary roles and denied access");
    // Exercise the real audit SQL using the disposable schemas and roles.
    // The API test role has LOGIN but no password, and no role memberships.
    await db`CREATE ROLE ${db(apiReader)} LOGIN`;
    await db`GRANT USAGE ON SCHEMA ${db(publishedSchema)} TO ${db(apiReader)}`;
    await db`GRANT SELECT ON ${table(publishedSchema, "map_snapshots")} TO ${db(apiReader)}`;
    const audit = (
      await fs.readFile(
        new URL("./verify-phac-development.sql", import.meta.url),
        "utf8",
      )
    )
      .replaceAll("'public'", "'" + publishedSchema + "'")
      .replaceAll("phac_ingestion_dev", archiveSchema)
      .replaceAll("phac_publication_dev", schema)
      .replaceAll("phac_ingestion_writer", archiveWriter)
      .replaceAll("phac_publication_writer", publicationWriter)
      .replaceAll("tracker_api", apiReader);
    const auditChecks = [
      "role_ok",
      "public_ok",
      "archive_ok",
      "ledger_ok",
      "isolation_ok",
    ];
    const assertAudit = (rows) => {
      assert.equal(rows.length, 3);
      for (const row of rows)
        for (const key of auditChecks)
          assert.equal(row[key], true, row.role_name + ": " + key);
    };
    for (const connection of [db, archiver, publisher])
      assertAudit(await connection.begin((sql) => sql.unsafe(audit)));

    // Only disposable roles are changed, with no password and no committed
    // LOGIN state. Verify the same grants with both login flags enabled.
    await db.begin(async (sql) => {
      await sql`ALTER ROLE ${sql(archiveWriter)} LOGIN`;
      await sql`ALTER ROLE ${sql(publicationWriter)} LOGIN`;
      const disabledExpectation = await sql.unsafe(audit);
      for (const row of disabledExpectation)
        assert.equal(row.role_ok, row.role_name === apiReader);
      await sql`SELECT set_config('phac.audit_ingestion_login', 'on', true), set_config('phac.audit_publication_login', 'on', true)`;
      assertAudit(await sql.unsafe(audit));
      for (const role of [archiveWriter, publicationWriter]) {
        await sql`SET LOCAL ROLE ${sql(role)}`;
        assertAudit(await sql.unsafe(audit));
        await sql`RESET ROLE`;
      }
      await sql`ALTER ROLE ${sql(archiveWriter)} NOLOGIN`;
      await sql`ALTER ROLE ${sql(publicationWriter)} NOLOGIN`;
    });
    // The catalog-based audit must not open the protected ledger to ingestion.
    assert.equal(
      (
        await archiver.begin(
          (sql) =>
            sql`SELECT has_schema_privilege(current_user, ${schema}, 'USAGE') AS allowed`,
        )
      )[0].allowed,
      false,
    );

    assert.deepEqual(await read(schema), baseline.files);
    const selected = await publisher.begin((sql) =>
      inspectDevelopmentPublication(sql, schema),
    );
    assert.equal(selected.status, "verified");
    assert.equal(selected.releaseId, anchor);
    assert.equal(selected.candidateId, anchor);
    assert.equal(selected.snapshots, 110);
    assert.equal(selected.publicPublicationPerformed, false);
    const initialPlan = await publisher.begin((sql) =>
      planDevelopmentReview(sql, selected, schema),
    );
    assert.equal(initialPlan.status, "unchanged");
    assert.equal(initialPlan.candidateId, anchor);
    await assert.rejects(
      publisher.begin(
        (sql) =>
          sql`SELECT raw_files FROM ${table(archiveSchema, "accepted_releases")}`,
      ),
      denied,
    );
    await assert.rejects(
      archiver.begin(
        (sql) => sql`SELECT * FROM ${table(schema, "reviewed_releases")}`,
      ),
      denied,
    );
    await assert.rejects(
      archiver.begin(
        (sql) => sql`DELETE FROM ${table(archiveSchema, "accepted_releases")}`,
      ),
      denied,
    );
    await assert.rejects(
      publisher.begin(
        (sql) =>
          sql`UPDATE ${table(schema, "reviewed_releases")} SET data_as_of='invalid'`,
      ),
      denied,
    );
    await assert.rejects(
      publisher.begin(
        (sql) => sql`DELETE FROM ${table(schema, "reviewed_releases")}`,
      ),
      denied,
    );
    for (const writer of [archiver, publisher]) {
      await assert.rejects(
        writer.begin(
          (sql) =>
            sql`UPDATE ${table(publishedSchema, "map_snapshots")} SET payload='{}'::jsonb`,
        ),
        denied,
      );
    }

    t.diagnostic(
      "Stage: validate synthetic candidate and archive first release",
    );
    const { load, retrieve } = await setup(t);
    const usBaseline = buildUsRegionalSnapshots();
    const build = async () => {
      const loaded = await load();
      const input = { ...loaded, baseline, usBaseline, geometry, pinned };
      input.candidate = buildStagedPhacMeasles(input);
      const candidateId = digest(
        candidateManifest(input.candidate, input.metadata, false),
      );
      const release = buildReviewedPhacProjection(input, {
        decision: "approve_selected_noncommercial_release",
        scope: "phac-regional-ytd-aggregates-only",
        candidateId,
        sourceDigest: input.metadata.contentDigest,
        reviewedOn: input.metadata.retrievedOn,
      });
      return { input, release };
    };
    const publish = (release, expectedReleaseId) =>
      appendReviewedPhacRelease(publisher, {
        schema,
        release,
        expectedReleaseId,
      });
    const first = await build();
    await assert.rejects(publish(first.release, anchor), /not accepted/);
    const archived = await syncPhacArchive(
      archiver,
      first.input,
      archiveOptions,
    );
    assert.equal(archived.status, "accepted_private");
    const pending = await publisher.begin((sql) =>
      planDevelopmentReview(sql, selected, schema),
    );
    assert.equal(pending.status, "review_required");
    assert.equal(pending.candidateId, archived.id);
    assert.equal(pending.expectedReleaseId, anchor);
    const review = {
      decision: "approve_selected_noncommercial_release",
      scope: "phac-regional-ytd-aggregates-only",
      candidateId: pending.candidateId,
      sourceDigest: pending.sourceDigest,
      reviewedOn: first.input.metadata.retrievedOn,
    };
    // Drive publication from the recovered durable original bytes using the
    // restricted archive role, not the staged filesystem or the owner.
    const accepted = await recoverPhacRelease(
      archiver,
      archived.id,
      archiveOptions,
    );
    const context = { baseline, usBaseline, geometry };
    const reviewed = buildArchivedReviewedRelease(accepted, context, review);
    assert.deepEqual(reviewed, first.release);
    assert.throws(
      () =>
        buildArchivedReviewedRelease(accepted, context, {
          ...review,
          sourceDigest: "0".repeat(64),
        }),
      /Archived review does not match/,
    );

    assert.equal(
      (await syncPhacArchive(archiver, first.input, archiveOptions)).status,
      "unchanged",
    );
    t.diagnostic("Stage: verify fresh-runner replay and rejection");
    // Emulate a new ephemeral runner retrieving identical official bytes one
    // day later. The accepted ID, first acquisition evidence and rows must
    // stay exactly as they were even though the fresh candidate ID differs.
    const initial = first.input.metadata;
    const retrievedAt = new Date(
      Date.parse(initial.retrievedAt) + 86_400_000,
    ).toISOString();
    const retrievedOn = retrievedAt.slice(0, 10);
    const freshMetadata = {
      ...initial,
      retrievedAt,
      retrievedOn,
      source: {
        ...initial.source,
        attribution: initial.source.attribution.replace(
          "retrieved " + initial.retrievedOn + " UTC.",
          "retrieved " + retrievedOn + " UTC.",
        ),
      },
    };
    const withMetadata = (metadata) => ({
      ...first.input,
      metadata,
      candidate: buildStagedPhacMeasles({ ...first.input, metadata }),
    });
    const fresh = withMetadata(freshMetadata);
    assert.notEqual(
      digest(candidateManifest(fresh.candidate, fresh.metadata, false)),
      archived.id,
    );
    const archiveState = () =>
      db`SELECT id,xmin::text AS version FROM ${table(archiveSchema, "accepted_releases")} ORDER BY id`;
    const before = await archiveState();
    const revisions = await count(archiveSchema, "observation_revisions");
    const payloadCount = await count(archiveSchema, "archived_payloads");
    const freshReplay = await syncPhacArchive(archiver, fresh, archiveOptions);
    assert.equal(freshReplay.status, "unchanged");
    assert.equal(freshReplay.id, archived.id);
    assert.equal(freshReplay.inserted, 0);
    assert.deepEqual(await archiveState(), before);
    assert.equal(
      await count(archiveSchema, "observation_revisions"),
      revisions,
    );
    assert.equal(await count(archiveSchema, "archived_payloads"), payloadCount);
    const drift = withMetadata({
      ...freshMetadata,
      source: {
        ...freshMetadata.source,
        attribution: "Unreviewed " + freshMetadata.source.attribution,
      },
    });
    await assert.rejects(
      syncPhacArchive(archiver, drift, archiveOptions),
      /different validated candidate/,
    );
    assert.deepEqual(await archiveState(), before);
    assert.deepEqual(await read(schema), baseline.files);
    t.diagnostic("Stage: concurrent reviewed selection");
    const results = await Promise.all([
      publish(reviewed, anchor),
      publish(reviewed, anchor),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [
      "accepted_development",
      "unchanged",
    ]);
    assert.deepEqual(await read(schema), first.release.files);
    t.diagnostic("Stage: correction, rollback and recovery");
    await retrieve(fixture({ cases: 2, update: "2026-12-23 15:00:00" }));
    const second = await build();
    await syncPhacArchive(archiver, second.input, archiveOptions);
    await assert.rejects(publish(second.release, anchor), /Stale/);
    const ledger = table(schema, "reviewed_releases");
    await db`ALTER TABLE ${ledger} ADD CONSTRAINT test_reject_correction CHECK (source_update <> '2026-12-23 15:00:00')`;
    await assert.rejects(
      publish(second.release, first.release.id),
      (error) => error.code === "23514",
    );
    assert.deepEqual(await read(schema), first.release.files);
    assert.equal(await count(schema, "reviewed_releases"), 2);
    await db`ALTER TABLE ${ledger} DROP CONSTRAINT test_reject_correction`;
    assert.equal(
      (await publish(second.release, first.release.id)).status,
      "accepted_development",
    );
    assert.deepEqual(await read(schema), second.release.files);
    const corrected = await publisher.begin((sql) =>
      inspectDevelopmentPublication(sql, schema),
    );
    assert.equal(corrected.releaseId, second.release.id);
    assert.equal(corrected.candidateId, second.release.manifest.candidateId);
    assert.equal(corrected.snapshots, 110);
    assert.equal(corrected.publicPublicationPerformed, false);
    const correctedPlan = await publisher.begin((sql) =>
      planDevelopmentReview(sql, corrected, schema),
    );
    assert.equal(correctedPlan.status, "unchanged");
    assert.equal(correctedPlan.candidateId, corrected.candidateId);
    t.diagnostic("Stage: read-only first production promotion plan");
    const promotion = await publisher.begin(
      "isolation level repeatable read read only",
      async (sql) => {
        const [transaction] = await sql`SELECT current_user AS role,
          current_setting('transaction_read_only') AS read_only,
          current_setting('transaction_isolation') AS isolation`;
        assert.equal(transaction.role, publicationWriter);
        assert.equal(transaction.read_only, "on");
        assert.equal(transaction.isolation, "repeatable read");
        const verified = await inspectDevelopmentPublication(sql, schema);
        const plan = await planDevelopmentReview(sql, verified, schema);
        return planPhacPromotion(sql, plan, context, schema);
      },
    );
    assert.equal(promotion.status, "promotion_review_required");
    assert.equal(
      promotion.targetResourceDigest,
      digest(resourceDigests(second.release.files)),
    );
    assert.equal(promotion.productionBaselineVerified, false);
    assert.equal(promotion.publicPublicationPerformed, false);
    assert.equal(await count(schema, "reviewed_releases"), 3);
    assert.equal(await count(archiveSchema, "accepted_releases"), 3);
    assert.equal(await count(archiveSchema, "observation_revisions"), 39);
    t.diagnostic(
      "Stage: first serving publication, atomic rollback and replay",
    );
    const [servingSelection] = await publisher.begin(
      (sql) =>
        sql`SELECT * FROM ${table(schema, "reviewed_releases")} WHERE id=${second.release.id}`,
    );
    await db`CREATE SCHEMA ${db(storage)}`;
    await sync(
      db,
      {
        files: baseline.files,
        bundles: baseline.bundles.filter(
          (b) => b.datasets[0].diseaseId === "measles",
        ),
      },
      { schema: storage },
    );
    const setupSql = (
      await fs.readFile(new URL("./phac-serving.sql", import.meta.url), "utf8")
    )
      .replaceAll("phac_serving_writer", writer)
      .replaceAll(/\bphac_serving\b/g, serving)
      .replaceAll("public.", storage + ".");
    await db.begin(async (sql) => {
      await sql.unsafe(setupSql);
      await sql`GRANT ${sql(writer)} TO CURRENT_USER`;
    });
    const restricted = as(writer);
    const args = {
      schema: serving,
      plan: correctedPlan,
      context,
      selected: servingSelection,
      approvedPromotionDigest: promotion.promotionDigest,
    };
    const apply = (overrides = {}) =>
      publishPhacServing(restricted, { ...args, ...overrides });
    const events = table(serving, "phac_serving_events");
    const prior = await count(storage, "observation_revisions");
    await assert.rejects(
      apply({ approvedPromotionDigest: anchor }),
      /exact reviewed/,
    );
    await assert.rejects(apply({ schema: "public" }), /unsafe serving/);
    await assert.rejects(
      restricted.begin(
        (sql) =>
          sql`UPDATE ${table(serving, "map_snapshots")} SET payload='{}'`,
      ),
      denied,
    );
    await assert.rejects(
      restricted.begin(
        (sql) => sql`DELETE FROM ${table(serving, "observation_revisions")}`,
      ),
      denied,
    );
    await db`ALTER TABLE ${events} ADD CONSTRAINT reject_event CHECK(false)`;
    await assert.rejects(apply(), (e) => e.code === "23514");
    assert.deepEqual(await read(storage), baseline.files);
    assert.equal(await count(storage, "observation_revisions"), prior);
    await db`ALTER TABLE ${events} DROP CONSTRAINT reject_event`;
    const servingResults = await Promise.all([apply(), apply()]);
    assert.deepEqual(servingResults.map((r) => r.status).sort(), [
      "published_rehearsal",
      "unchanged",
    ]);
    assert.equal(await count(storage, "observation_revisions"), prior + 13);
    assert.equal(await count(serving, "phac_serving_events"), 1);
    assert.deepEqual(await read(storage), second.release.files);
    await db`UPDATE ${table(storage, "map_snapshots")} SET payload='{}' WHERE path='disease-catalog.json'`;
    await assert.rejects(apply(), /unexpected serving baseline/);
    const recovered = await recoverPhacRelease(db, archived.id, archiveOptions);
    for (const [key, bytes] of Object.entries(first.input.files))
      assert.equal(recovered.release.raw_files[key], bytes.toString("base64"));
    assert.deepEqual(await read(publishedSchema), baseline.files);
    assert.equal((await init()).releaseId, second.release.id);
    await assert.rejects(
      publish(first.release, second.release.id),
      /Review required/,
    );
  },
);

test(
  "pinned CSV backfill verifies exact bytes, skips replay and refuses to overwrite corruption",
  { timeout: 120_000 },
  async (t) => {
    const db = connect();
    const schema = "test_" + randomUUID().replaceAll("-", "");
    const publishedSchema = "test_" + randomUUID().replaceAll("-", "");
    const options = { schema, publishedSchema };
    t.diagnostic("Temporary schemas: " + [schema, publishedSchema].join(", "));
    t.after(async () => {
      t.diagnostic("Cleanup: dropping temporary schemas");
      try {
        await db`DROP SCHEMA IF EXISTS ${db(schema)} CASCADE`;
        await db`DROP SCHEMA IF EXISTS ${db(publishedSchema)} CASCADE`;
        t.diagnostic("Cleanup: confirmed");
      } finally {
        await db.end({ timeout: 5 });
      }
    });
    t.diagnostic("Stage: read-only connection preflight");
    await db.begin("read only", (sql) => sql`SELECT 1`);
    t.diagnostic("Stage: seed isolated snapshot fixture");
    const baseline = buildSnapshots();
    const anchor = digest(resourceDigests(baseline.files));
    const { files, metadata } = await (await setup(t)).load();
    const input = {
      baseline,
      pinned: { ...pinned, artifacts: metadata.artifacts },
      files,
    };
    await seedSnapshotFixture(t, db, publishedSchema, baseline.files);
    t.diagnostic("Stage: initialize isolated archive");
    await initPhacArchive(db, input, options);
    t.diagnostic("Stage: reject invalid backfill inputs");
    const releases = db(schema + ".accepted_releases");
    const read = async () =>
      (
        await db`SELECT xmin::text AS version,raw_files FROM ${releases} WHERE id=${anchor}`
      )[0];
    const backfill = (data = input) =>
      backfillPinnedPhacFiles(db, data, options);
    await assert.rejects(
      backfill({
        ...input,
        files: {
          ...files,
          "updateDate.csv": files["updateDate.csv"].subarray(1),
        },
      }),
      /artifact mismatch/,
    );
    await assert.rejects(
      backfill({ ...input, pinned: { ...input.pinned, reportWeek: 1 } }),
      /baseline mismatch/,
    );
    assert.deepEqual((await read()).raw_files, {});
    t.diagnostic("Stage: concurrent backfill, exact bytes and replay");
    const results = await Promise.all([backfill(), backfill()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [
      "archived",
      "unchanged",
    ]);
    const saved = await read();
    const { release } = await recoverPhacRelease(db, anchor, options);
    for (const [name, bytes] of Object.entries(files))
      assert.equal(release.raw_files[name], bytes.toString("base64"));
    assert.equal((await backfill()).status, "unchanged");
    assert.deepEqual(await read(), saved);
    t.diagnostic("Stage: corrupt archive refusal");
    await db`UPDATE ${releases} SET raw_files=raw_files - 'updateDate.csv' WHERE id=${anchor}`;
    const corrupted = await read();
    await assert.rejects(backfill(), /Incomplete pinned originals/);
    await assert.rejects(
      recoverPhacRelease(db, anchor, options),
      /Incomplete pinned originals/,
    );
    assert.deepEqual(await read(), corrupted);
  },
);
