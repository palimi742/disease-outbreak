import { positivityColor } from "../../lib/influenza";
import { mexicoColor } from "../../lib/mexicoInfluenza";

export default function MapKey({
  mexicoMode,
  metric,
  metricColor,
  reportingNote,
}) {
  const color = metricColor ?? (mexicoMode ? mexicoColor : positivityColor);
  const maximum = metric?.scale[1] ?? 100;
  return (
    <aside className="map-key" aria-label="Map key">
      <strong>
        {metric
          ? metric.name
          : mexicoMode
            ? "Mexico — classified-case share"
            : "Influenza — test positivity"}{" "}
        ({metric?.unit ?? "%"})
      </strong>
      <div
        className="key-gradient"
        style={{
          background: `linear-gradient(to right,${[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => color(t * maximum)).join(",")})`,
        }}
      />
      <div className="key-ticks">
        <span>0</span>
        <span>{(maximum / 2).toLocaleString("en-US")}</span>
        <span>
          {maximum.toLocaleString("en-US")}
          {metric ? "+" : "%"}
        </span>
      </div>
      {reportingNote && <p className="key-reporting-note">{reportingNote}</p>}
      <span className="key-unavailable">
        <i /> {mexicoMode ? "No data / outside Mexico" : "No data"}
      </span>
    </aside>
  );
}
