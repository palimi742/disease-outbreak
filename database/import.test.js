import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { connect } from "./connect.js";
import { sync } from "./import.js";
import {
  buildBaselineSnapshots,
  buildNationalSnapshots,
  buildUsRegionalSnapshots,
  buildSnapshots,
} from "../scripts/snapshots/build-snapshots.js";

test(
  "migrations, full snapshot parity, replay, rollback and revision history",
  { timeout: 300_000 },
  async (t) => {
    const schema = "test_" + randomUUID().replaceAll("-", "");
    const db = connect();
    const progress = (message) => console.log(`[database test] ${message}`);
    t.after(async () => {
      try {
        progress("Removing temporary test schema");
        await db`DROP SCHEMA IF EXISTS ${db(schema)} CASCADE`;
      } finally {
        await db.end({ timeout: 5 });
      }
    });
    progress("Connecting and creating isolated schema");
    await db`CREATE SCHEMA ${db(schema)}`;
    const syncTest = (candidate) =>
      sync(db, candidate, { schema, onProgress: progress });
    const table = (name) => db(`${schema}.${name}`);
    const candidate = buildSnapshots();
    const count = candidate.bundles.reduce(
      (n, b) => n + b.observations.length,
      0,
    );
    progress("Checking schema isolation");
    await assert.rejects(
      sync(db, candidate, { schema: `${schema}_missing` }),
      /Unable to select requested import schema/,
    );
    const national = buildNationalSnapshots();
    const us = buildUsRegionalSnapshots();
    progress(`Importing ${count - 65} baseline observations`);
    assert.equal((await syncTest(national)).inserted, count - 65);
    progress("Importing 52 CDC regional observations");
    assert.equal((await syncTest(us)).inserted, 52);
    progress("Importing 13 PHAC regional observations");
    assert.equal((await syncTest(candidate)).inserted, 13);
    progress("Checking idempotent replay");
    assert.equal((await syncTest(candidate)).inserted, 0);
    progress("Checking snapshot parity");
    const rows = await db`SELECT * FROM ${table("map_snapshots")}`;
    assert.equal(rows.length, Object.keys(candidate.files).length);
    for (const { path, payload } of rows) {
      const file = new URL("../src/data/maps/" + path, import.meta.url);
      assert.deepEqual(payload, JSON.parse(await readFile(file, "utf8")), path);
    }
    const [{ total }] =
      await db`SELECT count(*)::int total FROM ${table("observations")}`;
    assert.equal(total, count);
    progress("Checking release snapshot rollback and re-publication");
    assert.equal((await syncTest(us)).snapshots, 110);
    for (const {
      path,
      payload,
    } of await db`SELECT path, payload FROM ${table("map_snapshots")}`) {
      assert.deepEqual(payload, us.files[path], path);
    }
    assert.equal((await syncTest(candidate)).inserted, 0);
    for (const {
      path,
      payload,
    } of await db`SELECT path, payload FROM ${table("map_snapshots")}`) {
      assert.deepEqual(payload, candidate.files[path], path);
    }
    const baseline = buildBaselineSnapshots();
    assert.equal((await syncTest(baseline)).snapshots, 108);
    const rolledBack = await db`SELECT path FROM ${table("map_snapshots")}`;
    assert.ok(
      !rolledBack.some(
        ({ path }) =>
          path === "measles.json" || path === "measles-details.json",
      ),
    );
    // The snapshot rollback intentionally retains observational revision history.
    assert.equal((await syncTest(candidate)).inserted, 0);
    assert.equal(
      (await db`SELECT count(*)::int AS n FROM ${table("map_snapshots")}`)[0].n,
      110,
    );
    progress("Checking rollback and observation revision history");
    const original = candidate.bundles.find(
      (b) => b.datasets[0].id === "cdc-arbonet-dengue",
    );
    const change = structuredClone(original);
    const tx = change.series.find((s) => s.locationId === "US-TX");
    const row = change.observations.find((o) => o.seriesId === tx.id);
    const before = row.value;
    row.value = before + 1;
    await assert.rejects(
      syncTest({ bundles: [change], files: candidate.files }),
      /new ingestion run/,
    );
    change.runs[0].id = "synthetic-test";
    row.provenance.ingestionRunId = "synthetic-test";
    change.observations = [row];
    const invalid = structuredClone(original);
    invalid.observations[0].value = -1;
    await assert.rejects(
      syncTest({ bundles: [change, invalid], files: candidate.files }),
      /Invalid value/,
    );
    assert.equal(
      (
        await db`SELECT 1 FROM ${table("ingestion_runs")} WHERE id='synthetic-test'`
      ).length,
      0,
    );
    await syncTest({ bundles: [change], files: candidate.files });
    const history =
      await db`SELECT value::int FROM ${table("observation_revisions")} WHERE series_id=${tx.id} AND period=${db.json(row.period)} ORDER BY value::int`;
    assert.deepEqual(
      history.map((r) => r.value),
      [before, before + 1],
    );
    const [latest] =
      await db`SELECT value::int FROM ${table("observations")} WHERE series_id=${tx.id} AND period=${db.json(row.period)}`;
    assert.equal(latest.value, before + 1);
  },
);
