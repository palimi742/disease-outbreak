import { formatValue, metrics } from "../../../src/lib/surveillance/catalog.js";
import test from "node:test";
import assert from "node:assert/strict";
import { WHO_MEASLES_HEADERS } from "../../../src/lib/surveillance/whoMeasles.js";
import {
  rsvRows,
  rubellaRows,
  nationalBundle,
} from "../../../src/lib/surveillance/whoNational.js";
import { buildNationalCandidate } from "../../snapshots/build-national-candidate.js";
import {
  buildNationalView,
  nationalMapData,
} from "../../../src/lib/views/nationalView.js";
import { searchDiseases } from "../../../src/lib/diseaseCatalogData.js";
import { regions } from "../../../src/lib/globeAreas.js";
const row = {
  ISO_YEAR: "2026",
  ISO_WEEK: "48",
  ISO_WEEKSTARTDATE: "2026-11-23",
  ORIGIN_SOURCE: "SENTINEL",
  RSV: "2",
  RSV_PROCESSED: "10",
  COUNTRY_CODE: "USA",
  COUNTRY_AREA_TERRITORY: "United States",
};
const meta = {
  artifact: { path: "test.csv", sha256: "a".repeat(64) },
  source: {
    id: "fixture",
    publisher: "Fixture",
    landingUrl: "https://example.org",
    attribution: "Fixture",
  },
  retrievedOn: "2026-12-15",
};
const bundle = (rows) =>
  nationalBundle("rsv", rsvRows(rows), meta, new Set(["USA"]));
test("RSV needs both sentinel counts and never uses influenza tests", () => {
  assert.equal(
    rsvRows([row, row, { ...row, ORIGIN_SOURCE: "NONSENTINEL" }]).length,
    1,
  );
  for (const [RSV, RSV_PROCESSED, expected] of [
    ["0", "5", 0],
    ["0", "0", null],
    ["1", "", null],
    ["", "1", null],
    ["2", "10", 20],
  ]) {
    assert.equal(
      rsvRows([{ ...row, RSV, RSV_PROCESSED, SPEC_PROCESSED_NB: "100" }])[0]
        .value,
      expected,
    );
  }
  assert.throws(() => bundle([{ ...row, RSV: "11" }]), /exceed/);
  assert.throws(() => bundle([row, { ...row, RSV: "3" }]), /duplicate/);
  assert.throws(() => bundle([{ ...row, RSV: "-1" }]), /count/);
});
test("Rubella uses only original reconciled September totals", () => {
  const parse = (total, part, month = "09") =>
    rubellaRows({
      headers: WHO_MEASLES_HEADERS,
      rows: [
        {
          rowNumber: 2,
          cells: [
            "AMR",
            "United States",
            "USA",
            "2026",
            month,
            "0",
            "0",
            "0",
            "99",
            "99",
            part,
            part,
            part,
            total,
            "0",
          ],
        },
      ],
    });
  assert.equal(parse(null, null)[0].value, null);
  assert.equal(parse("0", "0")[0].value, 0);
  assert.equal(parse("3", "1")[0].value, 3);
  assert.equal(parse("3", "1", "08").length, 0);
  assert.throws(() => parse("2", "1"), /disagree/);
  assert.throws(() => parse("0", null), /disagree/);
});
test("Private catalog resolves source rows and never colors subdivisions", () => {
  const baseline = { schemaVersion: 1, diseases: [] };
  const files = buildNationalCandidate(baseline, [bundle([row])]);
  assert.equal(baseline.diseases.length, 0);
  const [disease] = searchDiseases(
    files["disease-catalog.json"].diseases,
    "respiratory syncytial",
  );
  const map = files[disease.resources.map];
  assert.equal(map.localOnly, true);
  const details = files[disease.resources.details];
  const view = buildNationalView(
    disease,
    nationalMapData(map, true),
    { status: "ready", data: details },
    { id: "840", properties: {} },
  );
  assert.equal(view.selection.formattedValue, "20.00%");
  assert.equal(view.details.observation.components.denominator.value, 10);
  assert.equal(
    view.getObservation(regions.find((a) => a.properties.adm0_a3 === "USA")),
    null,
  );
  assert.equal(view.getObservation({ id: "124", properties: {} }), null);
});

test("Rubella case labels distinguish one, zero and missing", () => {
  const m = metrics.rubella_provisional_reported_cases;
  assert.equal(formatValue(1, m), "1 case");
  assert.equal(formatValue(0, m), "0 cases");
  assert.equal(formatValue(null, m), "No data");
});

import { sentinelRows } from "../../../src/lib/surveillance/whoNational.js";
import { detectionFields } from "../../../src/lib/surveillance/nationalCatalog.js";
import { reportBundles } from "../../prepare/national-reports.js";
test("Each respiratory count uses its own FluNet field and unit", () => {
  for (const [id, field] of Object.entries(detectionFields)) {
    const sample = { ...row, [field]: "1" };
    const rows = sentinelRows(
      [sample, sample, { ...sample, ORIGIN_SOURCE: "NONSENTINEL" }],
      id,
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].value, 1);
    assert.equal(rows[0].components, null);
    assert.equal(sentinelRows([{ ...sample, [field]: "" }], id)[0].value, null);
    assert.equal(sentinelRows([{ ...sample, [field]: "0" }], id)[0].value, 0);
    assert.throws(
      () => sentinelRows([{ ...sample, [field]: "-1" }], id),
      /Invalid WHO count/,
    );
    const b = nationalBundle(id, rows, meta, new Set(["USA"]));
    const files = buildNationalCandidate({ schemaVersion: 1, diseases: [] }, [
      b,
    ]);
    const [disease] = files["disease-catalog.json"].diseases;
    assert.equal(disease.metrics[0].unit, "detections");
    const view = buildNationalView(
      disease,
      nationalMapData(files[disease.resources.map], true),
      {},
      { id: "840", properties: {} },
    );
    assert.equal(view.selection.formattedValue, "1 detection");
    assert.equal(formatValue(0, view.metric), "0 detections");
  }
});
test("Report validation rejects missing countries and incorrect totals", () => {
  assert.throws(
    () => reportBundles({ cholera: {} }, meta.artifact, {}),
    /reconciliation/,
  );
  const cholera = Object.fromEntries(
    Array.from({ length: 29 }, (_, i) => ["country" + i, 1]),
  );
  assert.throws(
    () => reportBundles({ cholera }, meta.artifact, {}),
    /reconciliation/,
  );
});

import {
  latestReports,
  respiratoryRows,
} from "../../../src/lib/surveillance/whoNational.js";
test("Latest usable week keeps zero, labels the setting and never combines sources", () => {
  const next = {
    ...row,
    ISO_WEEK: "49",
    ISO_WEEKSTARTDATE: "2026-11-30",
    ORIGIN_SOURCE: "NONSENTINEL",
    RSV: "0",
  };
  const candidates = respiratoryRows(
    [row, next, { ...next, ORIGIN_SOURCE: "SENTINEL", RSV: "" }],
    "rsv",
  );
  const [report] = latestReports(candidates);
  assert.equal(report.value, 0);
  assert.equal(report.period.end, "2026-12-06");
  assert.equal(report.sourceDetails.ORIGIN_SOURCE, "NONSENTINEL");
  assert.equal(
    latestReports(
      respiratoryRows(
        [next, { ...next, ORIGIN_SOURCE: "SENTINEL", RSV: "3" }],
        "rsv",
      ),
    )[0].value,
    30,
  );
  assert.throws(() => latestReports([...candidates, report]), /Conflicting/);
  assert.throws(
    () => respiratoryRows([{ ...next, ISO_WEEK: "47" }], "rsv"),
    /Unexpected/,
  );
});
