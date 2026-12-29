import { randomUUID } from "node:crypto";
import { digest, importTransaction, resourceDigests } from "./import.js";

const paths = ["measles.json", "measles-details.json"];
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

// Preview only. The production importer deliberately rejects these payloads.
export async function publishPhacPreview(
  db,
  { schema, expected, target, releaseId },
) {
  check(/^test_[a-f0-9]{32}$/.test(schema), "Unsafe preview schema");
  check(
    /^[a-f0-9]{64}$/.test(expected) && /^[a-f0-9]{64}$/.test(releaseId),
    "Invalid preview identity",
  );
  const next = resourceDigests(target);
  check(
    Object.keys(next).length === 110 &&
      paths.every((path) => Object.hasOwn(next, path)),
    "Incomplete preview resources",
  );
  return importTransaction(db, schema, async (sql) => {
    // Cooperating publishers/importers are serialized by importTransaction.
    const read = async () =>
      resourceDigests(
        Object.fromEntries(
          (await sql`SELECT path,payload FROM map_snapshots`).map(
            ({ path, payload }) => [path, payload],
          ),
        ),
      );
    const current = await read();
    const before = digest(current);
    const after = digest(next);
    if (before === after) return { updated: 0, digest: after };
    check(before === expected, "Unexpected rehearsal baseline");
    check(
      digest(Object.keys(current).sort()) === digest(Object.keys(next).sort()),
      "Preview paths differ",
    );
    for (const path of Object.keys(next)) {
      check(
        paths.includes(path) || current[path] === next[path],
        "Unrelated preview resource differs",
      );
    }
    let updated = 0;
    for (const path of paths) {
      if (current[path] === next[path]) continue;
      const result =
        await sql`UPDATE map_snapshots SET payload=${sql.json(target[path])}
      WHERE path=${path} RETURNING payload`;
      check(
        result.length === 1 && digest(result[0].payload) === next[path],
        "Preview write rejected",
      );
      updated++;
    }
    check(digest(await read()) === after, "Preview verification failed");
    await sql`INSERT INTO publication_events (id, release_id, before_digest, after_digest)
      VALUES (${randomUUID()},${releaseId},${before},${after})`;
    return { updated, digest: after };
  });
}
