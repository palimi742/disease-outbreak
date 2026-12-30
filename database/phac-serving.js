import {
  digest,
  importTransaction,
  loadBundle,
  resourceDigests,
} from "./import.js";
import { buildPhacPromotionPlan } from "./phac-promotion-plan.js";

const same = (a, b) => digest(a) === digest(b);
const check = (condition, message) => {
  if (!condition) throw new Error("Publication rejected: " + message);
};

// Check the exact persisted run, including the actual rows, not only its
// stored digest. The ordinary importer's metadata and detail shapes are reused.
async function verifyRun(sql, bundle) {
  const {
    runs: [run],
    observations,
    ...catalog
  } = bundle;
  delete catalog.series;
  const [stored] = await sql`SELECT dataset_id, content_digest, metadata
    FROM ingestion_runs WHERE id=${run.id}`;
  check(
    stored?.dataset_id === run.datasetId &&
      stored.content_digest === digest(bundle) &&
      same(stored.metadata, { run, ...catalog }),
    "historical run differs",
  );
  const rows =
    await sql`SELECT id,series_id,period,status,value::text AS value,details
    FROM observation_revisions WHERE run_id=${run.id}`;
  const ordered = (values) =>
    [...values].sort((a, b) => a.id.localeCompare(b.id));
  const actual = rows.map((row) => ({
    ...row.details,
    id: row.id,
    seriesId: row.series_id,
    period: row.period,
    status: row.status,
    value: row.value === null ? null : Number(row.value),
  }));
  check(
    same(ordered(actual), ordered(observations)),
    "historical observations differ",
  );
}

async function verifyRegistry(sql, bundle) {
  const [dataset] = bundle.datasets;
  const [stored] =
    await sql`SELECT disease_id,source_id FROM datasets WHERE id=${dataset.id}`;
  check(
    stored?.disease_id === dataset.diseaseId &&
      stored.source_id === dataset.sourceId,
    "existing dataset registry differs",
  );
  const rows =
    await sql`SELECT s.id,s.dataset_id,s.metric_id,s.location_id,s.definition_id,s.dimensions,
    d.metadata AS definition,l.name AS location_name,l.level,l.parent_id
    FROM series s JOIN definitions d ON s.definition_id=d.id
    JOIN locations l ON s.location_id=l.id WHERE s.dataset_id=${dataset.id}`;
  check(
    rows.length === bundle.series.length &&
      bundle.series.every((stream) => {
        const location = bundle.locations.find(
          (l) => l.id === stream.locationId,
        );
        const definition = bundle.definitions.find(
          (d) => d.id === stream.definitionId,
        );
        const row = rows.find((r) => r.id === stream.id);
        return (
          row &&
          same(row, {
            id: stream.id,
            dataset_id: stream.datasetId,
            metric_id: stream.metricId,
            location_id: stream.locationId,
            definition_id: stream.definitionId,
            dimensions: stream.dimensions,
            definition,
            location_name: location.name,
            level: location.level,
            parent_id: location.parentId,
          })
        );
      }),
    "existing PHAC series registry differs",
  );
}

// First promotion only. Both targets use the restricted views in phac-serving.sql.
export async function publishPhacServing(
  db,
  { schema, plan, context, selected, approvedPromotionDigest },
) {
  const live = schema === "phac_serving";
  check(live || /^test_[a-f0-9]{32}$/.test(schema), "unsafe serving schema");
  const promotion = buildPhacPromotionPlan(plan, context, selected);
  check(
    promotion.status === "promotion_review_required" &&
      approvedPromotionDigest === promotion.promotionDigest,
    "exact reviewed promotion digest required",
  );
  const bundle = selected.bundle;
  const pinned = context.baseline.bundles.at(-1);
  const run = bundle.runs[0];
  const baseline = promotion.expectedPublicBaselineDigest;
  const target = promotion.targetResourceDigest;
  const resources = selected.resource_digests;
  const event = {
    release_id: promotion.selectedReleaseId,
    promotion_digest: promotion.promotionDigest,
    before_digest: baseline,
    after_digest: target,
    run_id: run.id,
  };
  return importTransaction(db, schema, async (sql) => {
    if (live) {
      const [identity] =
        await sql`SELECT current_user AS role, session_user AS login,
        rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls
        OR EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
        OR EXISTS (SELECT FROM pg_class c WHERE c.relnamespace='public'::regnamespace
          AND c.relkind IN ('r','p','v') AND has_table_privilege(c.oid,'INSERT, UPDATE, DELETE, TRUNCATE'))
        AS elevated FROM pg_roles r WHERE rolname=current_user`;
      check(
        identity?.role === "phac_serving_writer" &&
          identity.login === identity.role &&
          !identity.elevated,
        "unexpected serving permissions",
      );
    }
    const read = async () =>
      resourceDigests(
        Object.fromEntries(
          (await sql`SELECT path,payload FROM map_snapshots`).map(
            ({ path, payload }) => [path, payload],
          ),
        ),
      );
    const current = digest(await read());
    check(
      current === baseline || current === target,
      "unexpected serving baseline",
    );
    await verifyRegistry(sql, pinned);
    await verifyRun(sql, pinned);
    const history =
      await sql`SELECT id FROM ingestion_runs WHERE dataset_id=${run.datasetId}`;
    const events =
      await sql`SELECT release_id,promotion_digest,before_digest,after_digest,run_id FROM phac_serving_events`;
    const result = {
      snapshots: 110,
      digest: target,
      productionBaselineVerified: live,
      publicPublicationPerformed: false,
    };
    // Never treat matching map bytes alone as proof of publication.
    if (current === target) {
      check(
        events.length === 1 &&
          same(events[0], event) &&
          same(
            history.map((r) => r.id).sort(),
            [pinned.runs[0].id, run.id].sort(),
          ),
        "matching snapshots lack exact publication history",
      );
      await verifyRun(sql, bundle);
      return { status: "unchanged", inserted: 0, updated: 0, ...result };
    }
    check(
      events.length === 0 &&
        history.length === 1 &&
        history[0].id === pinned.runs[0].id,
      "first promotion history differs",
    );
    const inserted = await loadBundle(sql, bundle, {
      existingRegistryOnly: true,
    });
    check(inserted === 13, "expected thirteen new observation revisions");
    await verifyRun(sql, bundle);
    for (const [path, payload] of [
      ["measles.json", selected.measles_map],
      ["measles-details.json", selected.measles_details],
    ]) {
      const rows =
        await sql`UPDATE measles_pair SET payload=${sql.json(payload)}
        WHERE path=${path} RETURNING payload`;
      check(
        rows.length === 1 && digest(rows[0].payload) === resources[path],
        "serving update rejected",
      );
    }
    check(digest(await read()) === target, "serving snapshot parity failed");
    await sql`INSERT INTO phac_serving_events ${sql(event)}`;
    return {
      status: live ? "published" : "published_rehearsal",
      inserted,
      updated: 2,
      ...result,
      publicPublicationPerformed: live,
    };
  });
}
