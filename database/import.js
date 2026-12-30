import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { diseases, metrics } from "../src/lib/surveillance/catalog.js";
import { canonical, acceptBundle } from "../src/lib/surveillance/contracts.js";

export async function migrate(sql) {
  const dir = new URL("./migrations/", import.meta.url);
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
  for (const filename of (await readdir(dir))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      (await sql`SELECT 1 FROM schema_migrations WHERE filename=${filename}`)
        .length
    )
      continue;
    await sql.unsafe(await readFile(new URL(filename, dir), "utf8"));
    await sql`INSERT INTO schema_migrations(filename) VALUES (${filename})`;
  }
}

// Use the shared subdivision code only when the provider covers the whole area.
function area(l) {
  const code = l.externalCodes.provider;
  return !l.geographyNote && /^[A-Z]{2}-[A-Z0-9]+$/.test(code) ? code : l.id;
}

export async function loadBundle(
  sql,
  b,
  { existingRegistryOnly = false } = {},
) {
  acceptBundle(b);
  const { runs, observations, ...catalog } = b;
  if (runs.length !== 1 || b.datasets.length !== 1)
    throw Error("Expected one snapshot run per dataset");
  const [run] = runs;
  const digest = createHash("sha256").update(canonical(b)).digest("hex");
  const [prior] =
    await sql`SELECT content_digest FROM ingestion_runs WHERE id=${run.id}`;
  if (prior) {
    if (prior.content_digest !== digest)
      throw Error("Changed data requires a new ingestion run: " + run.id);
    return 0;
  }
  // The restricted publisher checks the existing registry before appending.
  if (!existingRegistryOnly) {
    for (const s of b.sources)
      await sql`INSERT INTO sources VALUES (${s.id},${s.publisher},${sql.json(s)}) ON CONFLICT(id) DO UPDATE SET metadata=excluded.metadata,publisher=excluded.publisher`;
    for (const d of b.datasets) {
      await sql`INSERT INTO datasets VALUES (${d.id},${d.diseaseId},${d.sourceId},${sql.json(d)}) ON CONFLICT(id) DO UPDATE SET metadata=excluded.metadata`;
      for (const id of d.metricIds)
        await sql`INSERT INTO dataset_metrics VALUES (${d.id},${id}) ON CONFLICT DO NOTHING`;
    }
    const locations = new Map(b.locations.map((l) => [l.id, area(l)]));
    await sql`INSERT INTO locations SELECT v->>'key',v->>'name',v->>'level',v->>'parentId'
 FROM jsonb_array_elements(${sql.json(b.locations.map((l) => ({ ...l, key: area(l) })))}::jsonb) v
 ON CONFLICT(id) DO UPDATE SET name=excluded.name WHERE locations.name = replace(locations.id,'country:','')`;
    await sql`INSERT INTO definitions SELECT v->>'id',v FROM jsonb_array_elements(${sql.json(b.definitions)}::jsonb) v ON CONFLICT DO NOTHING`;
    await sql`INSERT INTO series SELECT v->>'id',v->>'datasetId',v->>'metricId',v->>'locationId',v->>'definitionId',v->'dimensions'
 FROM jsonb_array_elements(${sql.json(b.series.map((s) => ({ ...s, locationId: locations.get(s.locationId) })))}::jsonb) v ON CONFLICT(id) DO NOTHING`;
  }
  const metadata = { ...catalog };
  delete metadata.series;
  await sql`INSERT INTO ingestion_runs(id,dataset_id,content_digest,metadata) VALUES (${run.id},${run.datasetId},${digest},${sql.json({ run, ...metadata })})`;
  for (let i = 0; i < observations.length; i += 1000) {
    await sql`INSERT INTO observation_revisions(id,dataset_id,series_id,run_id,period,period_start,period_end,status,value,details)
 SELECT v->>'id',${run.datasetId},v->>'seriesId',v#>>'{provenance,ingestionRunId}',v->'period',
 (v#>>'{period,start}')::date,(v#>>'{period,end}')::date,v->>'status',(v->>'value')::numeric,
 v - ARRAY['id','seriesId','period','value','status']
 FROM jsonb_array_elements(${sql.json(observations.slice(i, i + 1000))}::jsonb) v`;
  }
  return observations.length;
}
export async function importTransaction(db, schema, work) {
  return db.begin(async (sql) => {
    if (schema !== undefined) {
      // Set the path inside each transaction, rather than relying on connection
      // startup settings that a managed database proxy may ignore.
      await sql`SET LOCAL search_path TO ${sql(schema)}`;
      const [{ current_schema }] = await sql`SELECT current_schema()`;
      if (current_schema !== schema)
        throw new Error("Unable to select requested import schema");
    }
    await sql`SELECT pg_advisory_xact_lock(7850091)`;
    return work(sql);
  });
}

export async function seedRegistry(sql) {
  for (const d of Object.values(diseases))
    await sql`INSERT INTO diseases VALUES (${d.id},${d.name},${d.aliases}) ON CONFLICT DO NOTHING`;
  for (const m of Object.values(metrics))
    await sql`INSERT INTO metrics VALUES (${m.id},${m.name},${m.kind},${m.unit},${m.definition}) ON CONFLICT DO NOTHING`;
}

export const digest = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
export const resourceDigests = (files) =>
  Object.fromEntries(
    Object.entries(files).map(([path, payload]) => [path, digest(payload)]),
  );

export async function sync(
  db,
  { bundles, files },
  {
    schema,
    onProgress,
    guardBaseline = schema === undefined || schema === "public",
    expectedBaseline,
  } = {},
) {
  if (
    bundles.some((b) => b.datasets.some((d) => d.localOnly)) ||
    Object.values(files).some((payload) => payload.localOnly === true)
  )
    throw new Error("Private candidate cannot enter the published importer");
  return importTransaction(db, schema, async (sql) => {
    await migrate(sql);
    onProgress?.("Migrations complete");
    if (guardBaseline) {
      const rows = await sql`SELECT path,payload FROM map_snapshots`;
      const current = digest(
        resourceDigests(
          Object.fromEntries(rows.map((r) => [r.path, r.payload])),
        ),
      );
      const next = digest(resourceDigests(files));
      if (rows.length && current !== next && current !== expectedBaseline)
        throw new Error(
          "Published baseline differs; review before explicit synchronization. Current digest: " +
            current,
        );
      if (expectedBaseline && current !== expectedBaseline && current !== next)
        throw new Error("Expected published baseline does not match");
    }
    await seedRegistry(sql);
    let inserted = 0;
    for (const b of bundles) {
      const count = await loadBundle(sql, b);
      inserted += count;
      onProgress?.(`${b.datasets[0].id}: ${count} new observations`);
    }
    await sql`DELETE FROM map_snapshots WHERE path NOT IN ${sql(Object.keys(files))}`;
    const entries = Object.entries(files);
    let published = 0;
    for (const [path, data] of entries) {
      await sql`INSERT INTO map_snapshots VALUES (${path},${sql.json(data)}) ON CONFLICT(path) DO UPDATE SET payload=excluded.payload WHERE map_snapshots.payload <> excluded.payload`;
      published++;
      if (published % 25 === 0 || published === entries.length)
        onProgress?.(`Snapshots processed: ${published}/${entries.length}`);
    }
    return { inserted, snapshots: Object.keys(files).length };
  });
}
