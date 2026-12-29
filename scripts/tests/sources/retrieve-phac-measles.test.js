import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { csvFormatRows } from "d3";
import { phacJurisdictions } from "../../../src/lib/surveillance/phacMeasles.js";
import { filenames, retrievePhacMeasles } from "../../retrieve/phac-measles.js";

// Synthetic transport fixtures, not observations or a release candidate.
const [marker, geo, globals, weekly] = filenames;
function fixture() {
  return {
    [marker]: "2026-12-21 15:00:00",
    [geo]: csvFormatRows([
      ["pruid", "pt_name", "num_new_cases", "num_cases", "last_onset_epi_week"],
      ...Object.entries(phacJurisdictions).map(([code, [name]]) => [
        code,
        name,
        "0",
        "0",
        "",
      ]),
      ["82", "International visitors", "0", "0", ""],
    ]),
    [globals]: csvFormatRows([
      ["Full description", "Variable name", "Value", "Value_fr", "Comments"],
      ...Object.entries({
        report_year: "2026",
        report_week: "49",
        week_start: "2026-12-06",
        week_end: "2026-12-12",
        measles_annual_total: "0",
        measles_annual_confirm: "0",
        measles_annual_probable: "0",
        measles_annual_int: "0",
        measles_annual_pt_count: "0",
        measles_new_can: "0",
        measles_new_int: "0",
        measles_new_total: "0",
        measles_new_confirm: "0",
        measles_new_probable: "0",
        measles_latest_week_onset: "0",
      }).map(([key, value]) => ["", key, value, "", ""]),
    ]),
    [weekly]: csvFormatRows([
      [
        "Epidemiological week of rash onset",
        ...Object.entries(phacJurisdictions).map(
          ([code, [name]]) => `${code}: ${name}`,
        ),
        "01: Canada",
      ],
      ...Array.from({ length: 53 }, (_, i) => [
        String(i + 1),
        ...Array(14).fill("0"),
      ]),
      ["TOTAL", ...Array(14).fill("0")],
    ]),
  };
}
const csv = (body, options = {}) =>
  new Response(body, {
    headers: { "content-type": "text/csv; charset=utf-8" },
    ...options,
  });
function transport(files, transform = () => undefined) {
  const requests = [];
  return {
    requests,
    fetcher: async (url, options) => {
      const name = url.split("/").at(-1);
      assert.equal(
        url,
        `https://health-infobase.canada.ca/src/data/measles-rubella/${name}`,
      );
      assert.ok(filenames.includes(name));
      assert.equal(options.redirect, "manual");
      assert.equal(options.credentials, "omit");
      assert.equal(options.cache, "no-store");
      assert.ok(options.signal);
      requests.push(name);
      return transform(name, requests.length) ?? csv(files[name]);
    },
  };
}

async function setup(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "phac-retrieval-test-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const files = fixture();
  const run = (mock, extra = {}) =>
    retrievePhacMeasles({
      root,
      fetcher: mock.fetcher,
      sleep: async () => {},
      ...extra,
    });
  const readCheck = () =>
    fs.readFile(path.join(root, "latest-check.json"), "utf8");
  return { root, files, run, readCheck };
}

test("stages exact original bytes with a private manifest and source metadata", async (t) => {
  const { root, files, run } = await setup(t);
  const mock = transport(files);
  const result = await run(mock);
  assert.deepEqual(mock.requests, [...filenames, marker]);
  assert.equal(result.status, "new");
  assert.equal(result.sourceDataAsOf, "2026-12-12");
  assert.equal(result.sourceUpdate, files[marker]);
  const archive = path.join(root, result.contentDigest);
  const manifest = JSON.parse(
    await fs.readFile(path.join(archive, "manifest.json"), "utf8"),
  );
  assert.equal(manifest.status, "staged_unvalidated");
  assert.equal(manifest.localOnly, true);
  for (const name of filenames) {
    assert.equal(
      await fs.readFile(path.join(archive, name), "utf8"),
      files[name],
    );
    assert.match(manifest.artifacts[name].sha256, /^[a-f0-9]{64}$/);
  }
  const pinnedArtifacts = Object.values(manifest.artifacts);
  assert.equal(
    (await run(transport(files), { pinnedArtifacts })).matchesPinnedRelease,
    true,
  );
});

test("unchanged bytes reuse the original archive and changed bytes stage a separate release", async (t) => {
  const { root, files, run } = await setup(t);
  const first = await run(transport(files));
  const manifest = path.join(root, first.contentDigest, "manifest.json");
  const original = await fs.readFile(manifest, "utf8");
  const second = await run(transport(files));
  assert.equal(second.status, "unchanged");
  assert.equal(second.contentDigest, first.contentDigest);
  assert.equal(await fs.readFile(manifest, "utf8"), original);
  const corrected = {
    ...files,
    [geo]: files[geo].replace("Alberta,0,0,", "Alberta,0,1,"),
  };
  const third = await run(transport(corrected));
  assert.equal(third.status, "changed");
  assert.equal(third.previousDigest, first.contentDigest);
  assert.notEqual(third.contentDigest, first.contentDigest);
  assert.equal(await fs.readFile(manifest, "utf8"), original);
  assert.equal(
    await fs.readFile(path.join(root, third.contentDigest, geo), "utf8"),
    corrected[geo],
  );
});

test("changed release marker rejects a mixed acquisition without changing the previous check", async (t) => {
  const { root, files, run, readCheck } = await setup(t);
  await run(transport(files));
  const before = await readCheck();
  await assert.rejects(
    run(
      transport(files, (name, n) =>
        name === marker && n === 5 ? csv("2026-12-28 15:00:00") : undefined,
      ),
    ),
    /marker changed/,
  );
  assert.equal(await readCheck(), before);
  assert.equal((await fs.readdir(root)).length, 2);
});

test("access denials, redirects and rate limits are terminal, even with a redirect to an official host", async (t) => {
  const { root, files, run } = await setup(t);
  for (const status of [301, 401, 403, 429]) {
    const mock = transport(
      files,
      () =>
        new Response(null, {
          status,
          headers: { location: "https://health-infobase.canada.ca/" },
        }),
    );
    await assert.rejects(run(mock), new RegExp(`HTTP ${status}`));
    assert.deepEqual(mock.requests, [marker]);
    assert.deepEqual(await fs.readdir(root), []);
  }
});

test("transient errors retry only once, and failures preserve the last successful check", async (t) => {
  const { files, run, readCheck } = await setup(t);
  const retry = transport(files, (name, n) =>
    n === 1 ? new Response(null, { status: 503 }) : undefined,
  );
  await run(retry);
  assert.deepEqual(retry.requests, [marker, ...filenames, marker]);
  const before = await readCheck();
  const fail = transport(files, (name) =>
    name === geo ? new Response(null, { status: 503 }) : undefined,
  );
  await assert.rejects(run(fail), /HTTP 503/);
  assert.deepEqual(fail.requests, [marker, geo, geo]);
  assert.equal(await readCheck(), before);
});

test("malformed content, missing rows, invalid metadata and oversized responses fail closed", async (t) => {
  const { root, files, run } = await setup(t);
  for (const mock of [
    transport(files, (name) =>
      name === geo
        ? new Response("<html>login</html>", {
            headers: { "content-type": "text/html" },
          })
        : undefined,
    ),
    transport({ ...files, [geo]: "<html>login</html>" }),
    transport({
      ...files,
      [geo]: files[geo].split("\n").slice(0, -1).join("\n"),
    }),
    transport({
      ...files,
      [weekly]: files[weekly].split("\n").slice(0, -1).join("\n"),
    }),
    transport({
      ...files,
      [globals]: files[globals] + '\n,extra,,,"unfinished',
    }),
    transport({
      ...files,
      [globals]: files[globals].replace("2026-12-12", "2026-02-30"),
    }),
    transport(files, (name) =>
      name === geo ? csv("x".repeat(256 * 1024 + 1)) : undefined,
    ),
    transport(files, (name) =>
      name === geo
        ? csv(files[geo], {
            headers: { "content-type": "text/csv", "content-length": "9999" },
          })
        : undefined,
    ),
  ]) {
    await assert.rejects(run(mock));
    assert.deepEqual(await fs.readdir(root), []);
  }
});

test("corrupt staged bytes cannot be silently reused or replaced", async (t) => {
  const { root, files, run, readCheck } = await setup(t);
  const first = await run(transport(files));
  const before = await readCheck();
  const file = path.join(root, first.contentDigest, geo);
  await fs.writeFile(file, "corrupt");
  await assert.rejects(run(transport(files)), /integrity check/);
  assert.equal(await fs.readFile(file, "utf8"), "corrupt");
  assert.equal(await readCheck(), before);
});

test("an existing retrieval lock prevents overlapping runs", async (t) => {
  const { root, files, run } = await setup(t);
  await fs.mkdir(path.join(root, ".retrieve-lock"));
  const mock = transport(files);
  await assert.rejects(run(mock), /lock exists/);
  assert.deepEqual(mock.requests, []);
});

test("weekly download timeout retries once, preserves the archive and allows replay", async (t) => {
  const { root, files, run, readCheck } = await setup(t);
  const original = await run(transport(files));
  const before = await readCheck();
  const entries = await fs.readdir(root);
  const interrupted = transport(files, (name) => {
    if (name === weekly)
      throw new DOMException("synthetic timeout", "TimeoutError");
  });
  await assert.rejects(run(interrupted), /interrupted response \(timeout\)/);
  assert.deepEqual(interrupted.requests, [...filenames, weekly]);
  assert.equal(await readCheck(), before);
  assert.deepEqual((await fs.readdir(root)).sort(), entries.sort());
  const replay = await run(transport(files));
  assert.equal(replay.status, "unchanged");
  assert.equal(replay.contentDigest, original.contentDigest);
});
