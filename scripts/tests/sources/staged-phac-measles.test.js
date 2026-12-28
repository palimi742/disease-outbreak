import test from "node:test";
import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { csvFormatRows } from "d3";
import {
  phacJurisdictions,
  adaptStagedPhacMeasles,
} from "../../../src/lib/surveillance/phacMeasles.js";
import { retrievePhacMeasles, filenames } from "../../retrieve/phac-measles.js";
import { readStagedPhacMeasles } from "../../prepare/read-staged-phac-measles.js";
import { buildStagedPhacMeasles } from "../../snapshots/build-staged-phac-measles.js";
import {
  buildSnapshots,
  buildUsRegionalSnapshots,
} from "../../snapshots/build-snapshots.js";

const read = async (relative) =>
  JSON.parse(
    await fs.readFile(new URL(`../../../${relative}`, import.meta.url), "utf8"),
  );
const pinned = await read("data/raw/phac/measles/provenance.json");
const reviewedSchema = await read(
  "scripts/prepare/phac-measles-global-schema.json",
);
const geometry = await read("src/data/geography/north-america-regions.json");
const [marker, geo, globals, weekly] = filenames;
const entries = Object.entries(phacJurisdictions);

// Entirely synthetic observations. Only reviewed structural field descriptions
// and geography are reused; tests never need the original ignored CSVs.
function fixture({
  year = "2026",
  week = 50,
  start = "2026-12-13",
  end = "2026-12-19",
  update = "2026-12-22 15:00:00",
  cases = 3,
  variableSchema = reviewedSchema,
} = {}) {
  const values = {
    report_year: year,
    report_week: String(week),
    week_start: start,
    week_end: end,
    measles_annual_total: String(cases + 1),
    measles_annual_confirm: String(cases),
    measles_annual_probable: "1",
    measles_annual_int: "1",
    measles_annual_pt_count: "1",
    measles_new_can: "0",
    measles_new_int: "0",
    measles_new_total: "0",
    measles_new_confirm: "0",
    measles_new_probable: "0",
    measles_latest_week_onset: "1",
  };
  return {
    [marker]: update,
    [geo]: csvFormatRows([
      ["pruid", "pt_name", "num_new_cases", "num_cases", "last_onset_epi_week"],
      ...entries.map(([code, [name]]) => [
        code,
        name,
        "0",
        code === "48" ? String(cases) : "0",
        code === "48" ? "1" : "",
      ]),
      ["82", "International visitors", "0", "1", "1"],
    ]),
    [globals]: csvFormatRows([
      ["Full description", "Variable name", "Value", "Value_fr", "Comments"],
      ...Object.entries(variableSchema).map(
        ([key, [description, comments]]) => [
          description,
          key,
          values[key] ?? "",
          "",
          comments,
        ],
      ),
    ]),
    [weekly]: csvFormatRows([
      [
        "Epidemiological week of rash onset",
        ...entries.map(([code, [name]]) => `${code}: ${name}`),
        "01: Canada",
      ],
      ...[...Array.from({ length: 53 }, (_, i) => String(i + 1)), "TOTAL"].map(
        (label) => [
          label,
          ...entries.map(([code]) =>
            Number(label) > week
              ? ""
              : (label === "1" || label === "TOTAL") && code === "48"
                ? String(cases)
                : "0",
          ),
          label === "1" || label === "TOTAL" ? String(cases) : "0",
        ],
      ),
    ]),
  };
}
async function setup(t, files = fixture()) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "staged-phac-test-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const retrieve = (next = files) =>
    retrievePhacMeasles({
      root,
      pinnedArtifacts: pinned.artifacts,
      fetcher: async (url) =>
        new Response(next[url.split("/").at(-1)], {
          headers: { "content-type": "text/csv" },
        }),
    });
  const check = await retrieve();
  const load = () => readStagedPhacMeasles({ root, pinned, reviewedSchema });
  return { root, check, retrieve, load };
}

test("validates a later 2026 release and retains source values, zeros, and period identity", async (t) => {
  const { load, check } = await setup(t);
  const { raw, metadata, matchesPinnedRelease } = await load();
  const { bundle, diagnostics } = adaptStagedPhacMeasles(
    raw,
    metadata,
    geometry,
  );
  assert.equal(matchesPinnedRelease, false);
  assert.equal(diagnostics.regionalTotal, 3);
  assert.equal(diagnostics.internationalVisitors, 1);
  assert.equal(diagnostics.overallTotal, 4);
  assert.equal(diagnostics.mappedZeros, 12);
  assert.equal(bundle.observations.length, 13);
  assert.ok(bundle.datasets[0].localOnly);
  assert.equal(bundle.runs[0].artifactSetDigest, check.contentDigest);
  assert.ok(bundle.runs[0].id.includes(check.contentDigest));
  for (const row of bundle.observations) {
    assert.equal(row.value, Number(row.sourceDetails.num_cases));
    assert.equal(row.period.start, "2026-01-04");
    assert.equal(row.period.end, "2026-12-19");
    assert.equal(row.period.aggregation, "year_to_date");
  }
});

test("replaying identical bytes preserves bundle identity and same-cutoff revisions stay distinct", async (t) => {
  const { load, retrieve } = await setup(t);
  const a = await load();
  const first = adaptStagedPhacMeasles(a.raw, a.metadata, geometry);
  assert.equal((await retrieve()).status, "unchanged");
  const b = await load();
  assert.deepEqual(adaptStagedPhacMeasles(b.raw, b.metadata, geometry), first);
  await retrieve(fixture({ cases: 2, update: "2026-12-23 15:00:00" }));
  const c = await load();
  const revised = adaptStagedPhacMeasles(c.raw, c.metadata, geometry);
  assert.notEqual(first.bundle.runs[0].id, revised.bundle.runs[0].id);
  assert.deepEqual(first.bundle.series, revised.bundle.series);
  assert.equal(revised.diagnostics.regionalTotal, 2);
  assert.deepEqual(
    first.bundle.observations[0].period,
    revised.bundle.observations[0].period,
  );
});

test("rejects changed archive bytes and untrusted manifest source terms", async (t) => {
  const { root, check, load } = await setup(t);
  const directory = path.join(root, check.contentDigest);
  const file = path.join(directory, geo);
  const original = await fs.readFile(file);
  // Same-length mutation must fail SHA-256, not just size validation.
  const changed = Buffer.from(original);
  changed[0] = changed[0] === 65 ? 66 : 65;
  await fs.writeFile(file, changed);
  await assert.rejects(load(), /hash mismatch/);
  await fs.writeFile(file, original);
  const m = path.join(directory, "manifest.json");
  const manifest = JSON.parse(await fs.readFile(m, "utf8"));
  manifest.source.termsUrl = "https://example.invalid";
  await fs.writeFile(m, JSON.stringify(manifest));
  await assert.rejects(load(), /source\/reuse scope/);
});

test("rejects check metadata drift and digest tampering", async (t) => {
  const { root, check, load } = await setup(t);
  const file = path.join(root, "latest-check.json");
  await fs.writeFile(
    file,
    JSON.stringify({ ...check, sourceDataAsOf: "2026-12-18" }),
  );
  await assert.rejects(load(), /manifest\/check mismatch/);
  await fs.writeFile(
    file,
    JSON.stringify({ ...check, contentDigest: "../outside" }),
  );
  await assert.rejects(load(), /latest-check metadata/);
});

test("requires review for changed global schema or descriptions", async (t) => {
  const { retrieve, load } = await setup(t);
  await retrieve(
    fixture({ variableSchema: { ...reviewedSchema, new_variable: ["", ""] } }),
  );
  await assert.rejects(load(), /schema\/description changed/);
  await retrieve(
    fixture({
      variableSchema: {
        ...reviewedSchema,
        measles_annual_confirm: ["Changed definition", ""],
      },
    }),
  );
  await assert.rejects(load(), /schema\/description changed/);
});

test("rejects stale source, same-marker changes against published release, and 2027 rollover", async (t) => {
  const { retrieve, load } = await setup(t);
  await retrieve(
    fixture({
      week: 48,
      start: "2026-11-29",
      end: "2026-12-05",
      update: "2026-12-20 15:00:00",
    }),
  );
  await assert.rejects(load(), /stale/);
  await retrieve(
    fixture({
      week: 49,
      start: "2026-12-06",
      end: "2026-12-12",
      update: pinned.sourceUpdate,
    }),
  );
  await assert.rejects(load(), /newer release marker/);
  await retrieve(
    fixture({
      year: "2027",
      week: 1,
      start: "2027-01-03",
      end: "2027-01-09",
      update: "2027-01-11 15:00:00",
    }),
  );
  await assert.rejects(load(), /rollover/);
});

test("rejects misaligned epidemiological weeks, missing counts and inconsistent weekly evidence", async (t) => {
  const { retrieve, load } = await setup(t);
  await retrieve(fixture({ start: "2026-12-14" }));
  const wrong = await load();
  assert.throws(
    () => adaptStagedPhacMeasles(wrong.raw, wrong.metadata, geometry),
    /week bounds/,
  );
  await retrieve(fixture());
  const { raw, metadata } = await load();
  // Confirm the unmodified fixture is valid before testing rejection, and
  // require the expected failure rather than accepting an unrelated error.
  assert.doesNotThrow(() => adaptStagedPhacMeasles(raw, metadata, geometry));
  for (const [mutate, expected] of [
    [
      (r) => (r.geographic.find((row) => row.pruid === "48").num_cases = ""),
      /Invalid or missing PHAC measles count/,
    ],
    [
      (r) => (r.weekly[0]["48: Alberta"] = "2"),
      /weekly national subtotal disagrees/,
    ],
    [
      (r) => (r.weekly[50]["48: Alberta"] = "0"),
      /Unexpected PHAC future week values/,
    ],
    [
      (r) =>
        (r.globals.find(
          (row) => row["Variable name"] === "measles_annual_confirm",
        ).Value = "4"),
      /dashboard totals disagree/,
    ],
  ]) {
    const altered = structuredClone(raw);
    mutate(altered);
    assert.throws(
      () => adaptStagedPhacMeasles(altered, metadata, geometry),
      expected,
    );
  }
});

test("candidate replaces only Canadian regional records, preserves all 110 paths and full baseline", async (t) => {
  const { load } = await setup(t);
  const { raw, metadata } = await load();
  const baseline = buildSnapshots();
  const usBaseline = buildUsRegionalSnapshots();
  const result = buildStagedPhacMeasles({
    raw,
    metadata,
    geometry,
    baseline,
    usBaseline,
  });
  assert.equal(result.summary.candidateResources, 110);
  assert.equal(result.summary.unchangedPublishedResources, 108);
  assert.deepEqual(result.summary.changedPaths, [
    "measles.json",
    "measles-details.json",
  ]);
  assert.equal(result.summary.previousCanadianRows, 13);
  assert.equal(result.summary.regionalTotal, 3);
  assert.equal(result.summary.unchangedNationalRows, 135);
  assert.equal(result.summary.unchangedCdcRows, 52);
  assert.equal(result.files["measles.json"].localOnly, true);
  assert.equal(result.files["measles.json"].regionalObservations.length, 65);
  assert.equal(
    result.files["measles.json"].regionalObservations.find(
      ([id]) => id === "CA-AB",
    )[1].value,
    3,
  );
  assert.equal(
    baseline.files["measles.json"].regionalObservations.find(
      ([id]) => id === "CA-AB",
    )[1].value,
    312,
  );
  assert.equal(Object.keys(result.baselineResourceDigests).length, 110);
  assert.deepEqual(
    result.files["disease-catalog.json"],
    baseline.files["disease-catalog.json"],
  );
});
