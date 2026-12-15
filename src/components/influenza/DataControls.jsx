import "./DataControls.css";
import { surveillanceSources as sources } from "../../config/diseases";

export default function DataControls({
  selectedDisease,
  enabled,
  weeks,
  week,
  onWeekChange,
  source,
  onSourceChange,
  validCount,
  fallbackCount,
}) {
  return (
    <section className="data-controls" aria-label="Disease data controls">
      <strong>{selectedDisease}</strong>
      {enabled ? (
        <>
          <label>
            Week starting{" "}
            <select
              value={week}
              onChange={(event) => onWeekChange(event.target.value)}
            >
              {weeks.map((item) => (
                <option key={item.weekStart} value={item.weekStart}>
                  {item.weekStart}
                </option>
              ))}
            </select>
          </label>
          <label>
            Surveillance{" "}
            <select
              value={source}
              onChange={(event) => onSourceChange(event.target.value)}
            >
              {Object.entries(sources).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <span aria-live="polite">
            {validCount} countries/territories with usable data ({fallbackCount}{" "}
            using another source or earlier week)
          </span>
        </>
      ) : (
        <span role="status">Data has not been connected for this disease.</span>
      )}
    </section>
  );
}
