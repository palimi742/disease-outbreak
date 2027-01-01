import process from "node:process";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { digest, resourceDigests, sync } from "./import.js";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
import { composeNationalRelease } from "../scripts/snapshots/build-national-release.js";

const [action, approvedDigest, ...extra] = process.argv.slice(2);
if (
  !["plan", "publish"].includes(action) ||
  extra.length ||
  (action === "plan" && approvedDigest) ||
  (action === "publish" && !/^[a-f0-9]{64}$/.test(approvedDigest ?? ""))
) {
  throw Error(
    "Usage: national-release-run.js plan | publish <selection digest>",
  );
}
const baseline = buildSnapshots();
const release = JSON.parse(
  readFileSync(
    new URL(
      "../data/raw/national/downloads/selected-release.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const expanded = composeNationalRelease(baseline, release);
const selectionDigest = digest(release);
if (action === "publish" && approvedDigest !== selectionDigest)
  throw Error("Reviewed selection digest differs. Run plan again.");
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url)
  throw Error(
    "Configure an explicit database owner connection in the environment.",
  );
const target = new URL(url);
if (
  !["postgres:", "postgresql:"].includes(target.protocol) ||
  target.hostname.includes("-pooler.")
)
  throw Error("Use a direct PostgreSQL owner connection.");
const db = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
try {
  // Pinned 134-resource release reconstructed from b2b83ac and the original verified inputs.
  const december =
    "7f20db3b4b58c751891a784bad366cdeed03ce88719820b9c526781a09dd2d47";
  const original = digest(resourceDigests(baseline.files));
  const after = digest(resourceDigests(expanded.files));
  const current = await db.begin(
    "isolation level repeatable read read only",
    async (sql) => {
      const rows = await sql`SELECT path,payload FROM public.map_snapshots`;
      return digest(
        resourceDigests(
          Object.fromEntries(rows.map((r) => [r.path, r.payload])),
        ),
      );
    },
  );
  const before = current === december ? december : original;
  if (current !== before && current !== after)
    throw Error(
      "Target catalog differs from the pinned baseline and selected release. Preserve it and reconcile before publication.",
    );
  console.log({
    status: current === after ? "already_published" : "ready_to_publish",
    target: target.hostname,
    diseases: expanded.files["disease-catalog.json"].diseases.length,
    snapshots: Object.keys(expanded.files).length,
    selectionDigest,
    baselineDigest: before,
  });
  if (action === "publish") {
    console.log(
      await sync(db, expanded, {
        schema: "public",
        guardBaseline: true,
        expectedBaseline: before,
      }),
    );
  }
} finally {
  await db.end({ timeout: 5 });
}
