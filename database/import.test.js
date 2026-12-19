import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { connect } from "./connect.js";
import { sync } from "./import.js";
import { buildSnapshots } from "../scripts/build-snapshots.js";

test("migrations, full snapshot parity, replay, rollback and revision history", async (t) => {
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const db = connect({ connection: { search_path: schema } });
  await db`CREATE SCHEMA ${db(schema)}`;
  t.after(async () => {
    try {
      await db`DROP SCHEMA ${db(schema)} CASCADE`;
    } finally {
      await db.end();
    }
  });
  const [{ current_schema }] = await db`SELECT current_schema()`;
  assert.equal(current_schema, schema);
  const candidate = buildSnapshots();
  const count = candidate.bundles.reduce(
    (n, b) => n + b.observations.length,
    0,
  );
  assert.equal((await sync(db, candidate)).inserted, count);
  assert.equal((await sync(db, candidate)).inserted, 0);
  const rows = await db`SELECT * FROM map_snapshots`;
  assert.equal(rows.length, Object.keys(candidate.files).length);
  for (const { path, payload } of rows) {
    const file = new URL("../src/data/maps/" + path, import.meta.url);
    assert.deepEqual(payload, JSON.parse(await readFile(file, "utf8")), path);
  }
  const [{ total }] = await db`SELECT count(*)::int total FROM observations`;
  assert.equal(total, count);
  const original = candidate.bundles.find(
    (b) => b.datasets[0].id === "cdc-arbonet-dengue",
  );
  const change = structuredClone(original);
  const tx = change.series.find((s) => s.locationId === "US-TX");
  const row = change.observations.find((o) => o.seriesId === tx.id);
  const before = row.value;
  row.value = before + 1;
  await assert.rejects(
    sync(db, { bundles: [change], files: candidate.files }),
    /new ingestion run/,
  );
  change.runs[0].id = "synthetic-test";
  row.provenance.ingestionRunId = "synthetic-test";
  change.observations = [row];
  const invalid = structuredClone(original);
  invalid.observations[0].value = -1;
  await assert.rejects(
    sync(db, { bundles: [change, invalid], files: candidate.files }),
    /Invalid value/,
  );
  assert.equal(
    (await db`SELECT 1 FROM ingestion_runs WHERE id='synthetic-test'`).length,
    0,
  );
  await sync(db, { bundles: [change], files: candidate.files });
  const history =
    await db`SELECT value::int FROM observation_revisions WHERE series_id=${tx.id} AND period=${db.json(row.period)} ORDER BY value::int`;
  assert.deepEqual(
    history.map((r) => r.value),
    [before, before + 1],
  );
  const [latest] =
    await db`SELECT value::int FROM observations WHERE series_id=${tx.id} AND period=${db.json(row.period)}`;
  assert.equal(latest.value, before + 1);
});
