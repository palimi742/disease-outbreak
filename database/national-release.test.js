import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
import { composeNationalRelease } from "../scripts/snapshots/build-national-release.js";
import { connect } from "./connect.js";
import { sync } from "./import.js";

test(
  "expanded release imports, replays, and retains all baseline resources in an isolated schema",
  { timeout: 300_000 },
  async (t) => {
    const release = JSON.parse(
      readFileSync(
        new URL(
          "../data/raw/national/downloads/selected-release.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const baseline = buildSnapshots(),
      expanded = composeNationalRelease(baseline, release);
    const schema = "test_national_" + randomUUID().replaceAll("-", "");
    const db = connect();
    let created = false;
    t.after(async () => {
      try {
        if (created) await db`DROP SCHEMA ${db(schema)} CASCADE`;
      } finally {
        await db.end({ timeout: 5 });
      }
    });
    await db`CREATE SCHEMA ${db(schema)}`;
    created = true;
    assert.equal((await sync(db, baseline, { schema })).snapshots, 110);
    const count = release.bundles.reduce(
      (sum, b) => sum + b.observations.length,
      0,
    );
    assert.deepEqual(await sync(db, expanded, { schema }), {
      inserted: count,
      snapshots: 134,
    });
    assert.deepEqual(await sync(db, expanded, { schema }), {
      inserted: 0,
      snapshots: 134,
    });
    const rows =
      await db`SELECT path,payload FROM ${db(schema + ".map_snapshots")}`;
    assert.equal(rows.length, 134);
    for (const { path, payload } of rows)
      assert.deepEqual(payload, expanded.files[path], path);
  },
);
