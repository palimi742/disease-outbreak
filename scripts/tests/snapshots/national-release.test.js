import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildSnapshots } from "../../snapshots/build-snapshots.js";
import { composeNationalRelease } from "../../snapshots/build-national-release.js";
import { acceptBundle } from "../../../src/lib/surveillance/contracts.js";
import { createMapFetch } from "../../../backend/map-snapshots.js";
import { createDiseaseCatalogFetch } from "../../../backend/disease-catalog.js";
import { nationalMetricIds } from "../../../src/lib/surveillance/nationalCatalog.js";

const path = new URL(
  "../../../data/raw/national/downloads/selected-release.json",
  import.meta.url,
);
const release = existsSync(path) ? JSON.parse(readFileSync(path)) : null;
test("Unreviewed national releases cannot enter the existing public baseline", () => {
  const baseline = buildSnapshots();
  assert.throws(
    () =>
      composeNationalRelease(baseline, {
        schemaVersion: 0,
        bundles: [],
        files: {},
      }),
    /Unsupported/,
  );
  assert.throws(
    () =>
      composeNationalRelease(baseline, {
        schemaVersion: 1,
        bundles: [],
        files: { "private.json": { localOnly: true } },
      }),
    /Private/,
  );
  assert.equal(baseline.files["disease-catalog.json"].diseases.length, 3);
});
test(
  "Selected national release preserves existing snapshots and serves every added map and detail",
  { skip: !release },
  async () => {
    const baseline = buildSnapshots(),
      result = composeNationalRelease(baseline, release);
    assert.equal(result.files["disease-catalog.json"].diseases.length, 15);
    assert.equal(Object.keys(result.files).length, 134);
    assert.equal(
      release.bundles.reduce((n, b) => n + b.observations.length, 0),
      1216,
    );
    for (const [key, value] of Object.entries(baseline.files))
      if (key !== "disease-catalog.json")
        assert.deepEqual(result.files[key], value);
    for (const b of release.bundles) {
      acceptBundle(b);
      assert.equal(b.datasets[0].localOnly, false);
      assert.ok(b.sources[0].attribution);
      assert.ok(b.sources[0].license.url);
    }
    const lookup = (path) =>
      Object.hasOwn(result.files, path)
        ? JSON.stringify(result.files[path])
        : undefined;
    const map = createMapFetch(lookup),
      catalog = createDiseaseCatalogFetch(lookup);
    assert.equal(
      (
        await (
          await catalog(new Request("https://example.test/api/diseases"))
        ).json()
      ).diseases.length,
      15,
    );
    for (const id of Object.keys(nationalMetricIds)) {
      for (const path of [id + ".json", id + "-details.json"]) {
        const response = await map(
          new Request("https://example.test/api/maps?path=" + path),
        );
        assert.equal(response.status, 200, path);
        assert.deepEqual(await response.json(), result.files[path]);
      }
    }
    assert.equal(
      (
        await map(
          new Request(
            "https://example.test/api/maps?path=selected-release.json",
          ),
        )
      ).status,
      400,
    );
    const rows = result.files["rsv-details.json"].observations;
    assert.equal(rows["US-TX"].metricId, "rsv_reported_three_week_positivity");
    assert.equal(rows["US-TX"].components, null);
    assert.equal(rows["CA-ON"].components.numerator.value, 276);
    assert.equal(rows["CA-ON"].components.denominator.value, 12310);
    assert.equal(rows["CA-ON"].value, (100 * 276) / 12310);
    const changed = structuredClone(release);
    changed.files["rsv.json"].observations[0][1].value += 1;
    assert.throws(() => composeNationalRelease(baseline, changed), /mismatch/);
  },
);
