import test from "node:test";
import { pahoWeekPeriod } from "../../../src/lib/surveillance/pahoCalendar.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  adaptInfluenza,
  withSharedInfluenza,
} from "../../../src/lib/surveillance/influenzaAdapters.js";
import {
  adaptDengue,
  publishDengue,
} from "../../../src/lib/surveillance/dengueAdapter.js";
import {
  validateBundle,
  seriesIdentity,
  observationIdentity,
  acceptBundle,
} from "../../../src/lib/surveillance/contracts.js";
import { metrics, formatValue } from "../../../src/lib/surveillance/catalog.js";
import {
  nationalObservationsWithFallback,
  nationalObservationLabel,
  observationForArea,
} from "../../../src/lib/influenza.js";
import {
  dengueAreaColor,
  dengueAreaDescription,
} from "../../../src/lib/surveillance/dengueView.js";
const read = (path) =>
  JSON.parse(fs.readFileSync(new URL(`../../../${path}`, import.meta.url)));
const sample = read("data/raw/paho/dengue/country-table-ew44-2026.json");
for (const [provider, name] of [
  ["who", "influenza"],
  ["cdc", "cdc-influenza"],
  ["phac", "phac-influenza"],
  ["mexico", "mexico-influenza"],
]) {
  test(`${provider}: every legacy observation retains value, status, dates, details and identity`, () => {
    const input = read(`src/data/surveillance/${name}.json`);
    const before = JSON.stringify(input);
    const bundle = adaptInfluenza(input, provider);
    assert.deepEqual(validateBundle(bundle), []);
    assert.equal(bundle.observations.length, input.observations.length);
    bundle.observations.forEach((row, index) => {
      const legacy = input.observations[index];
      assert.equal(
        row.value,
        legacy.status === "valid" ? (legacy.positivity ?? legacy.value) : null,
      );
      assert.deepEqual(row.sourceDetails, legacy);
      assert.equal(row.period.start, legacy.periodStart ?? legacy.weekStart);
      assert.equal(
        row.provenance.sourceRecordLocator,
        `observations[${index}]`,
      );
    });
    assert.equal(JSON.stringify(input), before);
    assert.deepEqual(adaptInfluenza(input, provider), bundle);
  });
}
test("WHO fallback resolution and labels remain identical for all weeks and sources", () => {
  const input = read("src/data/surveillance/influenza.json");
  const adapted = withSharedInfluenza(input, "who");
  for (const { weekStart } of input.coverageByWeek)
    for (const source of ["SENTINEL", "NONSENTINEL", "NOTDEFINED"]) {
      const original = nationalObservationsWithFallback(
        input,
        weekStart,
        source,
      );
      const current = nationalObservationsWithFallback(
        adapted,
        weekStart,
        source,
      );
      for (const [code, row] of original) {
        const { shared, ...legacy } = current.get(code);
        assert.deepEqual(legacy, row);
        assert.equal(
          nationalObservationLabel(legacy),
          nationalObservationLabel(row),
        );
        assert.equal(
          shared.value,
          row.status === "valid" ? row.positivity : null,
        );
      }
    }
});
test("CDC unmapped geographies and partial New York are separate locations", () => {
  const bundle = adaptInfluenza(
    read("src/data/surveillance/cdc-influenza.json"),
    "cdc",
  );
  for (const name of ["New York City", "Puerto Rico", "Virgin Islands"])
    assert.ok(
      bundle.locations.find(
        (row) => row.name === name && row.level === "subnational",
      ),
    );
  assert.ok(
    bundle.locations.find(
      (row) => row.name === "New York" && row.id.endsWith(":partial"),
    ),
  );
});
test("regional fallback selects the same row, retaining national scope", () => {
  const raw = read("src/data/surveillance/influenza.json");
  const adapted = withSharedInfluenza(raw, "who");
  const national = nationalObservationsWithFallback(
    adapted,
    raw.window.suggestedWeek,
    "SENTINEL",
  );
  const area = { id: "US-AL", properties: { adm0_a3: "USA" } };
  const result = observationForArea(
    area,
    national,
    new Map(),
    new Set(["USA"]),
  );
  assert.equal(result, national.get("USA"));
  assert.equal(result.shared.sourceDetails.areaId, undefined);
});
test("official country sample reconciles totals and is accepted for noncommercial use", () => {
  assert.equal(
    sample.observations.reduce((sum, r) => sum + r.weeklyCases, 0),
    40081,
  );
  assert.equal(
    sample.observations.reduce((sum, r) => sum + r.cumulativeCases, 0),
    1891071,
  );
  const accepted = publishDengue(sample);
  assert.equal(accepted.observations.length, 18);
  assert.equal(accepted.runs[0].status, "accepted");
  assert.equal(accepted.runs[0].acceptedAt, sample.acceptedAt);
  assert.equal(accepted.sources[0].license.id, "CC-BY-NC-SA-3.0-IGO");
  assert.equal(accepted.datasets[0].license.id, "CC-BY-NC-SA-4.0");
  assert.equal(
    accepted.datasets[0].attribution.disclaimer,
    sample.adaptation.disclaimer,
  );
  assert.deepEqual(validateBundle(adaptDengue(sample)), []);
  assert.deepEqual(validateBundle(adaptDengue(sample, "year_to_date")), []);
  const weekly = adaptDengue(sample).observations[0];
  const cumulative = adaptDengue(sample, "year_to_date").observations[0];
  assert.equal(weekly.period.start, "2026-11-01");
  assert.equal(weekly.period.end, "2026-11-07");
  assert.equal(cumulative.period.start, "2026-01-04");
  assert.equal(cumulative.period.end, "2026-11-07");
  assert.equal(weekly.period.calendar, "PAHO");
  assert.equal(weekly.period.dateBasis, "unspecified");
  assert.equal(
    weekly.provenance.reportingPeriodEvidence.dateOrigin,
    "calendar_derived",
  );
  assert.ok(!weekly.qualityFlags.includes("publication_gate_pending"));
  assert.ok(weekly.qualityFlags.includes("calendar_derived_dates"));
});
// Modified observations below are synthetic contract scenarios; never served.
const fixture = () => ({
  ...structuredClone(sample),
  accepted: true,
  publicationBlockers: [],
  periodStart: "2026-11-01",
  periodEnd: "2026-11-07",
  accumulationStart: "2026-01-04",
});
test("synthetic dengue weekly, cumulative, zero, missing, revisions and definition identity", () => {
  const input = fixture();
  input.observations.push({
    countryCode: "CAN",
    countryName: "Canada",
    weeklyCases: null,
    cumulativeCases: null,
  });
  const weekly = publishDengue(input);
  const cumulative = publishDengue(input, "year_to_date");
  assert.equal(weekly.observations.at(-1).value, null);
  assert.equal(weekly.observations.at(-1).status, "missing");
  assert.equal(
    weekly.observations.find((row) => row.sourceDetails.countryCode === "VIR")
      .value,
    0,
  );
  assert.notEqual(
    observationIdentity(weekly.observations[0]),
    observationIdentity(cumulative.observations[0]),
  );
  const revised = structuredClone(weekly.observations[0]);
  revised.id = "revised-observation";
  revised.provenance.ingestionRunId = "revised-run";
  revised.value = 1;
  const history = structuredClone(weekly);
  history.runs.push({ ...history.runs[0], id: "revised-run" });
  history.observations.push(revised);
  assert.deepEqual(validateBundle(history), []);
  assert.equal(weekly.observations[0].value, 2);
  assert.notEqual(
    seriesIdentity(weekly.series[0]),
    seriesIdentity({ ...weekly.series[0], definitionId: "confirmed:2" }),
  );
  assert.equal(
    seriesIdentity({ ...weekly.series[0], dimensions: { a: 1, b: 2 } }),
    seriesIdentity({ ...weekly.series[0], dimensions: { b: 2, a: 1 } }),
  );
});
test("reject duplicate identities, invalid values, zero denominators and unknown references atomically", () => {
  const bundle = adaptInfluenza(
    read("src/data/surveillance/cdc-influenza.json"),
    "cdc",
  );
  for (const mutate of [
    (b) => b.observations.push(b.observations[0]),
    (b) => {
      b.observations[0].value = NaN;
    },
    (b) => {
      b.observations[0].components.denominator.value = 0;
    },
    (b) => {
      b.observations[0].seriesId = "unknown";
    },
    (b) => {
      b.observations[0].period.start = "garbage";
    },
  ]) {
    const candidate = structuredClone(bundle);
    mutate(candidate);
    assert.throws(() => acceptBundle(candidate));
    assert.equal(bundle.observations[0].value, 2.08);
  }
});
test("count and incidence use their own validation, units and presentation", () => {
  assert.equal(formatValue(0, metrics.dengue_suspected_cases), "0 cases");
  assert.equal(formatValue(null, metrics.dengue_suspected_cases), "No data");
  assert.equal(
    formatValue(250, metrics.dengue_reported_incidence),
    "250 per 100,000",
  );
  const bundle = publishDengue(fixture());
  bundle.datasets[0].metricIds = ["dengue_reported_incidence"];
  bundle.definitions[0].referencePopulation =
    "Synthetic national population; test only";
  for (const s of bundle.series) s.metricId = "dengue_reported_incidence";
  bundle.observations[0].value = 250.5;
  assert.deepEqual(validateBundle(bundle), []);
  const rows = new Map([["VIR", { ...bundle.observations[0], value: 0 }]]);
  const area = { id: "850", properties: { name: "Virgin Islands" } };
  assert.notEqual(
    dengueAreaColor(area, rows),
    dengueAreaColor(area, new Map()),
  );
  assert.match(dengueAreaDescription(area, rows), /0 cases/);
  assert.doesNotMatch(dengueAreaDescription(area, new Map()), /influenza|%/);
});

test("PAHO calendar handles year boundaries and rejects ISO date substitutions", () => {
  assert.deepEqual(pahoWeekPeriod(2026, 1), {
    start: "2026-01-04",
    end: "2026-01-10",
  });
  assert.deepEqual(pahoWeekPeriod(2026, 44), {
    start: "2026-11-01",
    end: "2026-11-07",
  });
  assert.deepEqual(pahoWeekPeriod(2026, 52), {
    start: "2026-12-27",
    end: "2027-01-02",
  });
  assert.deepEqual(pahoWeekPeriod(2020, 53), {
    start: "2020-12-27",
    end: "2021-01-02",
  });
  for (const [year, week] of [
    [2026, 53],
    [2026, 0],
    [2026, 1.5],
    [2026, NaN],
    [null, 44],
  ])
    assert.throws(() => pahoWeekPeriod(year, week));
  assert.throws(
    () =>
      adaptDengue({
        ...sample,
        periodStart: "2026-10-26",
        periodEnd: "2026-11-01",
      }),
    /reporting dates/,
  );
  assert.throws(
    () =>
      adaptDengue(
        { ...sample, accumulationStart: "2026-01-01" },
        "year_to_date",
      ),
    /reporting dates/,
  );
  assert.throws(
    () =>
      adaptDengue({
        ...sample,
        periodEnd: sample.sourcePublishedAt.slice(0, 10),
      }),
    /reporting dates/,
  );
  assert.throws(
    () => adaptDengue({ ...sample, accumulationStartWeek: null }),
    /reporting week/,
  );
});

test("PAHO publication requires scoped reuse clearance and attribution", () => {
  assert.throws(
    () => publishDengue({ ...sample, accepted: false }),
    /publication gates/,
  );
  assert.throws(
    () => publishDengue({ ...sample, publicationBlockers: ["review pending"] }),
    /publication gates/,
  );
  for (const mutate of [
    (input) => {
      input.reuseReview.status = "pending";
    },
    (input) => {
      input.reuseReview.confirmedUseContext = "commercial";
    },
    (input) => {
      input.source.license.id = "MIT";
    },
    (input) => {
      input.adaptation.license.id = "MIT";
    },
    (input) => {
      input.adaptation.citation = null;
    },
    (input) => {
      input.adaptation.disclaimer = null;
    },
    (input) => {
      input.acceptedAt = null;
    },
  ]) {
    const candidate = structuredClone(sample);
    mutate(candidate);
    assert.throws(() => publishDengue(candidate), /reuse clearance/);
  }
});
