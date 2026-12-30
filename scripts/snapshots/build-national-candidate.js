import { buildDiseaseCatalog } from "./build-disease-catalog.js";
import { validateDiseaseCatalog } from "../../src/lib/surveillance/diseaseCatalog.js";
import { acceptBundle } from "../../src/lib/surveillance/contracts.js";
export function buildNationalCandidate(baseline, bundles) {
  const files = {},
    publications = [];
  for (const bundle of bundles) {
    acceptBundle(bundle);
    const [dataset] = bundle.datasets;
    if (!dataset.localOnly || bundle.datasets.length !== 1)
      throw new Error("Expected private national dataset");
    const id = dataset.diseaseId;
    const resources = {
      map: id + ".json",
      details: id + "-details.json",
      periodCollections: [],
    };
    const series = new Map(bundle.series.map((s) => [s.id, s]));
    const observations = [],
      details = {};
    const first = bundle.observations[0].period;
    const period = bundle.observations.every(
      (o) => o.period.start === first.start && o.period.end === first.end,
    )
      ? first
      : null;
    for (const row of bundle.observations) {
      const s = series.get(row.seriesId);
      const code = s.locationId.slice("country:".length);
      if (
        Object.hasOwn(details, code) ||
        row.period.year !== 2026 ||
        row.period.granularity !== first.granularity
      )
        throw new Error("Mixed national snapshot");
      observations.push([
        code,
        {
          detailId: code,
          value: row.value,
          status: row.status,
          period: row.period,
          sourceDetails: s.dimensions.setting
            ? { ORIGIN_SOURCE: s.dimensions.setting }
            : {},
        },
      ]);
      details[code] = { ...row, metricId: s.metricId };
    }
    files[resources.map] = { localOnly: true, period, observations };
    files[resources.details] = {
      localOnly: true,
      source: bundle.sources[0],
      observations: details,
    };
    publications.push({ id, resources });
  }
  const added = buildDiseaseCatalog(files, publications, bundles);
  if (added.diseases.length !== bundles.length)
    throw new Error("Incomplete preview");
  files["disease-catalog.json"] = validateDiseaseCatalog({
    ...baseline,
    diseases: [...baseline.diseases, ...added.diseases].sort((a, b) =>
      a.id.localeCompare(b.id),
    ),
  });
  return files;
}
