export default function MetricSelector({
  metric,
  onMetricChange,
  mexicoAvailable = true,
}) {
  return (
    <section className="data-controls" aria-label="Influenza metric">
      <label>
        Metric{" "}
        <select
          value={metric}
          onChange={(event) => onMetricChange(event.target.value)}
        >
          <option value="positivity">
            Test positivity — worldwide sources
          </option>
          {mexicoAvailable && (
            <option value="mexico_classified_share">
              Mexico — confirmed share of classified USMER cases
            </option>
          )}
        </select>
      </label>
    </section>
  );
}
