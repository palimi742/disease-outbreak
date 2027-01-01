import test from "node:test";
import assert from "node:assert/strict";
import { digest, resourceDigests } from "../../../database/import.js";
import { existsSync, readFileSync } from "node:fs";
import { buildSnapshots } from "../../snapshots/build-snapshots.js";
import { composeNationalRelease } from "../../snapshots/build-national-release.js";
import { acceptBundle } from "../../../src/lib/surveillance/contracts.js";
import { createMapFetch } from "../../../backend/map-snapshots.js";
import { createDiseaseCatalogFetch } from "../../../backend/disease-catalog.js";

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
      1309,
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
    for (const [path, expected] of Object.entries(result.files)) {
      const response =
        path === "disease-catalog.json"
          ? await catalog(new Request("https://example.test/api/diseases"))
          : await map(
              new Request(
                "https://example.test/api/maps?path=" +
                  encodeURIComponent(path),
              ),
            );
      assert.equal(response.status, 200, path);
      assert.deepEqual(await response.json(), expected, path);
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
    const prev = new URL("previous-20261230.json", path);
    if (existsSync(prev)) {
      const old = JSON.parse(readFileSync(prev));
      assert.equal(
        digest(resourceDigests(composeNationalRelease(baseline, old).files)),
        "7f20db3b4b58c751891a784bad366cdeed03ce88719820b9c526781a09dd2d47",
      );
      for (const bundle of old.bundles)
        assert.deepEqual(
          release.bundles.find((b) => b.runs[0].id === bundle.runs[0].id),
          bundle,
          bundle.datasets[0].id,
        );
    }
    const rows = result.files["rsv-details.json"].observations;
    const mexico = rows["MX-CMX"];
    assert.equal(mexico.metricId, "rsv_cumulative_detections");
    assert.equal(mexico.value, 845);
    assert.equal(mexico.components, null);
    assert.equal(mexico.period.dateBasis, "onset");
    assert.equal(mexico.period.aggregation, "year_to_date");
    assert.equal(rows.KOR.metricId, "sentinel_detection_percent");
    assert.equal(rows.KOR.components, null);
    const rhino = result.files["rhinovirus-details.json"].observations;
    assert.equal(rhino.CAN.metricId, "rhinovirus_detections");
    assert.equal(rhino.MEX.metricId, "rhinovirus_detections");
    assert.equal(rhino.USA.metricId, "rv_ev_weekly_detections");
    assert.equal(rhino["MX-CMX"].metricId, "rv_ev_cumulative_detections");
    assert.equal(rhino["US-HHS-6"].period.granularity, "week");
    assert.equal(
      result.files["mpox-details.json"].observations["CA-YT"].status,
      "suppressed",
    );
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
