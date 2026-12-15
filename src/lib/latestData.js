// Choose recent, broadly reported data rather than the newest sparse week.
// This is a coverage heuristic, not a guarantee of epidemiological completeness.
export function latestReliablePeriod(observations, dateKey, valid) {
  const coverage = new Map();
  for (const row of observations) {
    const date = row[dateKey];
    if (!coverage.has(date)) coverage.set(date, new Set());
    if (valid(row)) coverage.get(date).add(row.areaId ?? row.countryCode);
  }
  const recent = [...coverage]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12);
  const peak = Math.max(0, ...recent.map(([, areas]) => areas.size));
  return peak
    ? recent.findLast(([, areas]) => areas.size >= peak * 0.9)[0]
    : null;
}
