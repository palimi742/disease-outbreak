import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { connect } from "./connect.js";
import { digest, resourceDigests, sync } from "./import.js";
import {
  initPhacArchive,
  syncPhacArchive,
  recoverPhacRelease,
} from "./phac-ingestion.js";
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

test(
  "private archive guards, revisions, replay, rollback, recovery and published isolation",
  { timeout: 300_000 },
  async (t) => {
    const db = connect();
    const schema = "test_" + randomUUID().replaceAll("-", "");
    const publishedSchema = "test_" + randomUUID().replaceAll("-", "");
    const options = { schema, publishedSchema };
    t.after(async () => {
      try {
        await db`DROP SCHEMA IF EXISTS ${db(schema)} CASCADE`;
        await db`DROP SCHEMA IF EXISTS ${db(publishedSchema)} CASCADE`;
      } finally {
        await db.end({ timeout: 5 });
      }
    });
    const baseline = buildSnapshots();
    const anchor = digest(resourceDigests(baseline.files));
    await db`CREATE SCHEMA ${db(publishedSchema)}`;
    await db`CREATE TABLE ${db(publishedSchema + ".map_snapshots")} (path text PRIMARY KEY,payload jsonb NOT NULL)`;
    const rows = Object.entries(baseline.files).map(([path, payload]) => ({
      path,
      payload,
    }));
    await db`INSERT INTO ${db(publishedSchema + ".map_snapshots")}
    SELECT v->>'path',v->'payload' FROM jsonb_array_elements(${db.json(rows)}::jsonb) v`;
    const published = async () =>
      Object.fromEntries(
        (
          await db`SELECT path,payload FROM ${db(publishedSchema + ".map_snapshots")}`
        ).map((r) => [r.path, r.payload]),
      );
    const { retrieve, load } = await setup(t);
    const usBaseline = buildUsRegionalSnapshots();
    const build = async () => {
      const input = await load();
      return {
        ...input,
        pinned,
        baseline,
        candidate: buildStagedPhacMeasles({
          ...input,
          geometry,
          baseline,
          usBaseline,
        }),
      };
    };
    const first = await build();
    await assert.rejects(
      initPhacArchive(db, first, { schema: "public", publishedSchema }),
      /Unsafe ingestion schema/,
    );
    assert.equal((await initPhacArchive(db, first, options)).inserted, 13);
    assert.equal(
      (await initPhacArchive(db, first, options)).status,
      "already_initialized",
    );
    await assert.rejects(
      sync(
        db,
        { bundles: [first.candidate.bundle], files: first.candidate.files },
        { schema: publishedSchema },
      ),
      /Private candidate/,
    );
    const imported = await syncPhacArchive(db, first, options);
    assert.equal(imported.inserted, 13);
    assert.equal(imported.change, "new_period");
    assert.equal(imported.status, "accepted_private");
    const replay = await syncPhacArchive(db, first, options);
    assert.equal(replay.status, "unchanged");
    assert.equal(replay.inserted, 0);
    await retrieve(fixture({ cases: 2, update: "2026-12-23 15:00:00" }));
    const second = await build();
    // Tamper a single public resource; the transaction must reject the new release.
    await db`UPDATE ${db(publishedSchema + ".map_snapshots")} SET payload='{}'::jsonb WHERE path='measles.json'`;
    await assert.rejects(
      syncPhacArchive(db, second, options),
      /Published database baseline differs/,
    );
    await db`UPDATE ${db(publishedSchema + ".map_snapshots")} SET payload=${db.json(baseline.files["measles.json"])} WHERE path='measles.json'`;
    // Force a database failure after observation insertion and snapshot archival.
    await db`ALTER TABLE ${db(schema + ".accepted_releases")} ADD CONSTRAINT test_reject_release CHECK (source_update <> '2026-12-23 15:00:00')`;
    await assert.rejects(
      syncPhacArchive(db, second, options),
      (error) => error.code === "23514",
    );
    const count = async (table) =>
      (await db`SELECT count(*)::int AS n FROM ${db(schema + "." + table)}`)[0]
        .n;
    assert.equal(await count("observation_revisions"), 26);
    assert.equal(await count("accepted_releases"), 2);
    const uniquePayloads = (...sets) =>
      new Set(sets.flatMap((files) => Object.values(resourceDigests(files))))
        .size;
    assert.equal(
      await count("archived_payloads"),
      uniquePayloads(baseline.files, first.candidate.files),
    );
    await db`ALTER TABLE ${db(schema + ".accepted_releases")} DROP CONSTRAINT test_reject_release`;
    const corrected = await syncPhacArchive(db, second, options);
    assert.equal(corrected.inserted, 13);
    assert.equal(corrected.change, "revision");
    assert.equal(await count("observation_revisions"), 39);
    assert.equal(await count("accepted_releases"), 3);
    assert.equal(
      await count("archived_payloads"),
      uniquePayloads(
        baseline.files,
        first.candidate.files,
        second.candidate.files,
      ),
    );
    await assert.rejects(
      syncPhacArchive(db, first, options),
      /Stale, regressing or same-marker/,
    );
    await retrieve(fixture({ cases: 4, update: "2026-12-23 15:00:00" }));
    await assert.rejects(
      syncPhacArchive(db, await build(), options),
      /Stale, regressing or same-marker/,
    );
    const recovered = await recoverPhacRelease(db, imported.id, options);
    assert.deepEqual(recovered.files, first.candidate.files);
    assert.deepEqual(recovered.release.bundle, first.candidate.bundle);
    for (const [name, bytes] of Object.entries(first.files))
      assert.equal(recovered.release.raw_files[name], bytes.toString("base64"));
    assert.deepEqual(
      (await recoverPhacRelease(db, anchor, options)).files,
      baseline.files,
    );
    assert.equal(digest(resourceDigests(await published())), anchor);
  },
);

test(
  "ordinary importer rejects an unapproved baseline replacement atomically",
  { timeout: 300_000 },
  async (t) => {
    const db = connect();
    const schema = "test_" + randomUUID().replaceAll("-", "");
    t.after(async () => {
      try {
        await db`DROP SCHEMA IF EXISTS ${db(schema)} CASCADE`;
      } finally {
        await db.end({ timeout: 5 });
      }
    });
    await db`CREATE SCHEMA ${db(schema)}`;
    const baseline = { bundles: [], files: { "example.json": { value: 1 } } };
    const next = { bundles: [], files: { "example.json": { value: 2 } } };
    const opts = { schema, guardBaseline: true };
    await sync(db, baseline, opts);
    await assert.rejects(sync(db, next, opts), /Published baseline differs/);
    assert.deepEqual(
      (await db`SELECT payload FROM ${db(schema + ".map_snapshots")}`)[0]
        .payload,
      { value: 1 },
    );
    await sync(db, next, {
      ...opts,
      expectedBaseline: digest(resourceDigests(baseline.files)),
    });
    await assert.rejects(
      sync(db, baseline, {
        ...opts,
        expectedBaseline: digest(resourceDigests(baseline.files)),
      }),
      /Published baseline differs/,
    );
  },
);
