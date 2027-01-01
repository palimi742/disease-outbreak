import { hhsRegions } from "../../src/lib/hhsRegions.js";
import { createHash } from "node:crypto";
import {
  acceptBundle,
  canonical,
  seriesIdentity,
} from "../../src/lib/surveillance/contracts.js";
import { nationalMetricIds } from "../../src/lib/surveillance/nationalCatalog.js";
import { metrics } from "../../src/lib/surveillance/catalog.js";
import { worldSearchAreas } from "../../src/lib/worldRegions.js";
import { countryCodeFor } from "../../src/lib/influenza.js";
import { buildDiseaseCatalog } from "./build-disease-catalog.js";
import { publishedSnapshotPaths } from "../../src/lib/surveillance/publishedResources.js";

const digest = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
const areas = new Map(
  [...worldSearchAreas, ...hhsRegions].map((area) => [
    area.properties.countryName ? area.id : countryCodeFor(area),
    area,
  ]),
);
const whoTerms =
  "https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions";
const cdcTerms = "https://www.cdc.gov/other/agencymaterials.html";
const licensed = (id, url) => ({ id, url });
const internationalSources = {
  "Hong Kong Department of Health": {
    license: licensed(
      "DATA.GOV.HK terms",
      "https://data.gov.hk/en/terms-and-conditions",
    ),
    credit:
      "Government of the Hong Kong SAR and Department of Health retain intellectual property rights. Centre for Health Protection, monthly notifiable diseases 2026, via DATA.GOV.HK.",
  },
  "KDCA PHWR": {
    license: licensed(
      "CC BY 4.0",
      "https://creativecommons.org/licenses/by/4.0/",
    ),
    credit:
      "© Korea Disease Control and Prevention Agency. Public Health Weekly Report 19(23), June 18, 2026. Week 24 figures selected and labels translated.",
  },
  "WHO Disease Outbreak News": {
    license: licensed(
      "WHO copyright policy",
      "https://www.who.int/about/policies/publishing/copyright",
    ),
    credit:
      "World Health Organization, Disease Outbreak News, Yellow fever in the WHO African Region, December 18, 2026. Reports from Burkina Faso, Côte d’Ivoire, Ghana and South Sudan.",
  },
};
const fallbackTerms = {
  "PHAC FluWatch+": licensed(
    "OGL-Canada",
    "https://open.canada.ca/open-government-licence-canada",
  ),
  "Public Health Agency of Canada": licensed(
    "Canada.ca noncommercial reproduction",
    "https://www.canada.ca/en/transparency/terms.html",
  ),
  "NSW Health": licensed(
    "CC BY 4.0",
    "https://www.health.nsw.gov.au/pages/copyright.aspx",
  ),
  PAHO: licensed(
    "CC BY-NC-SA 3.0 IGO",
    "https://www.paho.org/en/publications/permissions-and-licensing",
  ),
  "Pan American Health Organization": licensed(
    "CC BY-NC-SA 3.0 IGO",
    "https://www.paho.org/en/publications/permissions-and-licensing",
  ),
  "European Centre for Disease Prevention and Control": licensed(
    "ECDC reuse terms",
    "https://www.ecdc.europa.eu/en/ecdc-intellectual-property-notices",
  ),
};
function sourceProfile(source, code) {
  const { publisher, landingUrl } = source;
  const international = internationalSources[publisher];
  if (international)
    return {
      ...source,
      license: international.license,
      attribution:
        international.credit +
        " Accessed January 1, 2027. No endorsement implied.",
    };
  const isWho =
    publisher === "World Health Organization" || publisher === "WHO FluNet";
  const isCdc = publisher.startsWith("CDC ");
  const license = isWho
    ? licensed("WHO data terms", whoTerms)
    : isCdc
      ? licensed("CDC agency-material terms", cdcTerms)
      : (fallbackTerms[publisher] ??
        licensed(
          "Owner-reviewed reported facts; source-specific terms apply",
          landingUrl,
        ));
  return {
    ...source,
    publisher,
    landingUrl,
    license,
    attribution: [
      source.attribution?.replace(
        /Outbreak Tracker calculated RSV positivity\./,
        "Calculated RSV positivity is identified separately.",
      ),
      isWho
        ? "WHO and the reporting country or territory. Selected 2026 surveillance reports, accessed December 2026."
        : null,
      isCdc
        ? "Source: CDC. The original data are freely available at the source. This independent project is not endorsed by CDC, HHS or the US government."
        : null,
      publisher === "NSW Health"
        ? "© State of New South Wales NSW Ministry of Health. For current information see www.health.nsw.gov.au."
        : null,
      publisher === "PHAC FluWatch+"
        ? "Contains information licensed under the Open Government Licence – Canada."
        : null,
      publisher === "European Centre for Disease Prevention and Control"
        ? "ECDC and the reporting public health authorities, scientific institutes and health care providers and/or WHO. Original counts selected and reformatted."
        : null,
      code ? "Reporting location: " + code + "." : null,
      "Selected aggregate reports, accessed December 2026. No agency endorsement is implied.",
    ]
      .filter(Boolean)
      .join(" "),
  };
}
// Keep the metadata of immutable December runs byte-for-byte stable.
const review = {
  reviewedOn: "2026-12-30",
  basis:
    "Project owner confirmed the release of unchanged reported values. Calculated percentages and grouped counts are explicitly identified. No separate written authorization is claimed.",
  scope:
    "Selected aggregate observations, source dates and provenance only. Original downloads and case-level records are excluded.",
};
const candidateReview = {
  reviewedOn: "2027-01-01",
  basis:
    "Local candidate pending owner publication approval. Calculated percentages and grouped counts are explicitly identified. No separate written authorization is claimed.",
  scope:
    "Selected aggregate observations, source dates and provenance only. Original downloads and case-level records are excluded.",
};
const loc = (code) => {
  const a = areas.get(code);
  if (!a) throw Error("Unknown release location: " + code);
  const iso = countryCodeFor(a);
  const isRegion = Boolean(a.properties.countryName);
  return {
    id: isRegion ? "region:" + code : "country:" + iso,
    name: a.properties.name,
    level: isRegion ? "subnational" : "country",
    parentId: isRegion ? "country:" + iso : null,
    externalCodes: isRegion ? { provider: code, iso3: iso } : { iso3: iso },
  };
};
// Only the output of the checksum-verified private adapters enters this step.
export function selectNationalRelease(original, preview) {
  const bundles = [];
  const files = {};
  const selected = new Map();
  for (const b of original) {
    const d = b.datasets[0],
      id = d.diseaseId;
    const details = preview[id + "-details.json"].observations;
    const keep = b.observations.filter((r) =>
      Object.values(details).some((v) => v.id === r.id),
    );
    if (!keep.length) continue;
    const ids = new Set(keep.map((r) => r.seriesId));
    const s = b.series.filter((r) => ids.has(r.id));
    const run = b.runs[0],
      runId = run.id + ":selected-release-1";
    const source = sourceProfile(b.sources[0]);
    const bundle = acceptBundle({
      ...b,
      sources: [source],
      datasets: [
        {
          ...d,
          localOnly: false,
          license: source.license,
          attribution: source.attribution,
          reuseReview: review,
        },
      ],
      series: s,
      runs: [
        {
          ...run,
          id: runId,
          artifactReference: source.landingUrl,
          status: "validated_selected_extract",
        },
      ],
      observations: keep.map((row) => ({
        ...row,
        id: row.id.replace(run.id, runId),
        provenance: { ...row.provenance, ingestionRunId: runId },
      })),
    });
    bundles.push(bundle);
    keep.forEach((row, i) => selected.set(row.id, bundle.observations[i]));
  }
  // Each supplementary provider and metric has its own run. Report dates and
  // geographic units are carried forward without inferring missing totals.
  const groups = new Map();
  for (const [id, metricId] of Object.entries(nationalMetricIds)) {
    const details = preview[id + "-details.json"].observations;
    for (const [code, row] of Object.entries(details)) {
      if (selected.has(row.id)) continue;
      if (!row.source)
        throw Error("Unresolved private report " + id + ":" + code);
      const metric =
        row.metricId ??
        (id === "rsv" && !row.components
          ? "rsv_reported_three_week_positivity"
          : metricId);
      // New geographies from an existing source must not reimport its prior rows.
      const supplement =
        code.startsWith("US-HHS-") && id !== "rhinovirus"
          ? ":hhs"
          : row.status === "suppressed"
            ? ":suppressed"
            : "";
      const key = canonical([id, metric, row.source.landingUrl, supplement]);
      if (!groups.has(key))
        groups.set(key, {
          id,
          metric,
          supplement,
          source: row.source,
          rows: [],
        });
      groups.get(key).rows.push({ code, row });
    }
  }
  for (const {
    id,
    metric,
    supplement,
    source: rawSource,
    rows,
  } of groups.values()) {
    const datasetId =
      "national-release:" +
      id +
      ":" +
      digest(rawSource.landingUrl).slice(0, 16) +
      ":" +
      metric +
      supplement;
    const source = { ...sourceProfile(rawSource), id: datasetId };
    if (
      rawSource.publisher === "Secretaría de Salud, DGE" &&
      rows[0].row.metricId
    ) {
      source.license = licensed(
        "DGE open data source and conditions",
        rawSource.landingUrl,
      );
      source.attribution =
        "Secretaría de Salud, Dirección General de Epidemiología, Mexico. Respiratory surveillance extract dated December 14, 2026. Outbreak Tracker counted records by residence and symptom onset.";
    }
    // The source adapters already pin and reconcile their acquisition artifacts.
    // Here the hash identifies the selected rows, not the original download.
    const hash = digest(
      rows.map(({ code, row }) => ({
        code,
        value: row.value,
        period: row.period,
        definition: row.definition,
        components: row.components ?? null,
      })),
    );
    const runId = datasetId + ":" + hash;
    const locations = new Map(),
      definitions = [],
      series = [],
      observations = [];
    for (const { code, row } of rows) {
      const l = loc(code);
      locations.set(l.id, l);
      if (l.parentId) {
        const parent = loc(l.externalCodes.iso3);
        locations.set(parent.id, parent);
      }
      const definitionId = datasetId + ":" + code + ":definition";
      const method = row.definition;
      definitions.push({
        id: definitionId,
        version: 1,
        caseClassification: method,
        surveillanceSetting: "As reported by provider",
        populationScope: l.name,
        methodology: method,
      });
      const s = {
        datasetId,
        diseaseId: id,
        metricId: metric,
        locationId: l.id,
        definitionId,
        dimensions: {},
      };
      s.id = seriesIdentity(s);
      series.push(s);
      const weekly =
        code === "KOR" ||
        (id === "rsv" && !code.startsWith("MX-")) ||
        (Object.hasOwn(nationalMetricIds, id) &&
          metrics[metric].unit === "detections" &&
          !code.startsWith("MX-"));
      const period = {
        ...row.period,
        year: 2026,
        calendar: "Gregorian",
        granularity:
          weekly && metric !== "rsv_reported_three_week_positivity"
            ? "week"
            : "irregular",
        aggregation: weekly ? "interval" : "year_to_date",
        dateBasis: metric.endsWith("_notifications")
          ? "notification"
          : code.startsWith("MX-") && row.metricId
            ? "onset"
            : "unspecified",
      };
      const derived =
        Boolean(row.components) ||
        rawSource.publisher === "Secretaría de Salud, DGE" ||
        (rawSource.publisher === "CDC NNDSS" && code === "US-NY");
      const observation = {
        schemaVersion: 1,
        id: runId + ":" + code,
        seriesId: s.id,
        period,
        value: row.value,
        status: row.status,
        provisional: true,
        components: row.components ?? null,
        provenance: {
          ingestionRunId: runId,
          sourceRecordLocator:
            code + " / " + row.period.start + " to " + row.period.end,
          valueOrigin: derived ? "derived" : "source_reported",
          calculationVersion: derived ? "selected-aggregate-v1" : null,
        },
        qualityFlags: ["reporting_completeness_unknown"],
        sourceDetails: {
          sourceUrl: rawSource.landingUrl,
          selectedValue: row.value,
          definition: method,
        },
      };
      observations.push(observation);
      selected.set(id + ":" + code, observation);
    }
    bundles.push(
      acceptBundle({
        schemaVersion: 1,
        sources: [source],
        datasets: [
          {
            id: datasetId,
            sourceId: source.id,
            diseaseId: id,
            metricIds: [metric],
            coverage: "Selected national and regional reports",
            refreshPolicy: "Pinned manual review",
            dimensions: [],
            license: source.license,
            attribution: source.attribution,
            localOnly: false,
            reuseReview:
              supplement ||
              rows[0].row.metricId ||
              internationalSources[rawSource.publisher]
                ? candidateReview
                : review,
          },
        ],
        locations: [...locations.values()],
        definitions,
        series,
        runs: [
          {
            id: runId,
            datasetId,
            retrievedAt: null,
            retrievedOn: internationalSources[rawSource.publisher]
              ? "2027-01-01"
              : "2026-12-30",
            sourcePublishedAt: null,
            artifactReference: source.landingUrl,
            selectionHash: hash,
            adapterVersion: "selected-aggregate-v1",
            status: "validated_selected_extract",
          },
        ],
        observations,
      }),
    );
  }
  const sources = new Map(
    bundles.flatMap((b) =>
      b.observations.map((o) => [
        o.id,
        {
          source: b.sources[0],
          metricId: b.series.find((s) => s.id === o.seriesId).metricId,
        },
      ]),
    ),
  );
  for (const id of Object.keys(nationalMetricIds)) {
    const map = preview[id + ".json"],
      details = preview[id + "-details.json"];
    const observations = {};
    files[id + ".json"] = {
      localOnly: false,
      period: map.period,
      regionalNote: map.regionalNote ?? null,
      observations: map.observations.map(([code, row]) => {
        const d = details.observations[row.detailId];
        const o = selected.get(d.id) ?? selected.get(id + ":" + code);
        if (
          !o ||
          o.value !== row.value ||
          o.status !== row.status ||
          o.period.start !== row.period.start ||
          o.period.end !== row.period.end
        )
          throw Error("Selected values or dates differ: " + id + ":" + code);
        const profile = sources.get(o.id);
        const m = { ...row, period: o.period };
        observations[row.detailId] = {
          ...o,
          ...m,
          sourceDetails: { ...o.sourceDetails, ...m.sourceDetails },
          metricId: profile.metricId,
          source: profile.source,
        };
        return [code, m];
      }),
    };
    files[id + "-details.json"] = { localOnly: false, observations };
  }
  return { schemaVersion: 1, bundles, files };
}
export function composeNationalRelease(baseline, release) {
  if (release.schemaVersion !== 1) throw Error("Unsupported national release");
  if (
    release.bundles.some((b) =>
      b.datasets.some((d) => d.localOnly !== false),
    ) ||
    Object.values(release.files).some((f) => f.localOnly !== false)
  )
    throw Error("Private national release");
  const expected = Object.keys(nationalMetricIds)
    .flatMap((id) => [id + ".json", id + "-details.json"])
    .sort();
  if (
    canonical(Object.keys(release.files).sort()) !== canonical(expected) ||
    expected.some((path) => Object.hasOwn(baseline.files, path))
  )
    throw Error("Unexpected national release resource set");
  const bundles = [...baseline.bundles, ...release.bundles.map(acceptBundle)];
  const datasetIds = bundles.flatMap((b) => b.datasets.map((d) => d.id));
  if (new Set(datasetIds).size !== datasetIds.length)
    throw Error("Duplicate release dataset");
  const files = { ...baseline.files, ...release.files };
  const publications = [
    ...baseline.files["disease-catalog.json"].diseases.map(
      ({ id, resources }) => ({ id, resources }),
    ),
    ...Object.keys(nationalMetricIds).map((id) => ({
      id,
      resources: {
        map: id + ".json",
        details: id + "-details.json",
        periodCollections: [],
      },
    })),
  ];
  files["disease-catalog.json"] = buildDiseaseCatalog(
    files,
    publications,
    bundles,
  );
  publishedSnapshotPaths(files["disease-catalog.json"], files);
  return { files, bundles };
}
