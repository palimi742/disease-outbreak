// Display selection is independent of observation identity and ingestion history.
function servingRows(bundle) {
  const locations = new Map(bundle.locations.map((row) => [row.id, row]));
  const series = new Map(bundle.series.map((row) => [row.id, row]));
  const sources = new Map(bundle.sources.map((row) => [row.id, row]));
  const datasets = new Map(bundle.datasets.map((row) => [row.id, row]));
  return bundle.observations.map((row) => {
    const stream = series.get(row.seriesId);
    const source = sources.get(datasets.get(stream.datasetId).sourceId);
    return {
      ...row,
      countryCode: locations.get(stream.locationId).externalCodes.iso3,
      observedLocationLevel: locations.get(stream.locationId).level,
      observedLocationId: stream.locationId,
      metricId: stream.metricId,
      source,
    };
  });
}
function rank(a, b) {
  return (
    Number(b.status === "reported") - Number(a.status === "reported") ||
    b.period.end.localeCompare(a.period.end) ||
    Number(b.source.publisher === "PAHO") -
      Number(a.source.publisher === "PAHO") ||
    Number(b.period.granularity === "week") -
      Number(a.period.granularity === "week") ||
    a.id.localeCompare(b.id)
  );
}
// One country value: newest usable closed interval. Prefer PAHO when endpoints tie,
// then weekly resolution. Never add, difference or rescale source counts.
export function worldwideDengueRows(bundles, reportingYear = null) {
  const candidates = new Map();
  for (const bundle of bundles)
    for (const row of servingRows(bundle)) {
      if (
        row.observedLocationLevel !== "country" ||
        (reportingYear !== null && row.period.year !== reportingYear)
      )
        continue;
      if (!candidates.has(row.countryCode)) candidates.set(row.countryCode, []);
      candidates.get(row.countryCode).push(row);
    }
  return new Map(
    [...candidates].map(([code, rows]) => {
      rows.sort(rank);
      const row = rows[0];
      const newerMissing = rows.some(
        (other) =>
          other.status !== "reported" && other.period.end > row.period.end,
      );
      return [
        code,
        {
          ...row,
          fallbackReason:
            newerMissing && row.status === "reported"
              ? "latest_usable_reporting_stream"
              : null,
        },
      ];
    }),
  );
}

export function regionalDengueRows(bundles, reportingYear = null) {
  return new Map(
    bundles
      .flatMap(servingRows)
      .filter(
        (row) =>
          row.observedLocationLevel === "subnational" &&
          (reportingYear === null || row.period.year === reportingYear),
      )
      .map((row) => [row.observedLocationId, row]),
  );
}
