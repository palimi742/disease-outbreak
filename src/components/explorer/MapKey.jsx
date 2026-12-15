import { positivityColor } from "../../lib/influenza";
import { mexicoColor } from "../../lib/mexicoInfluenza";

export default function MapKey({ mexicoMode }) {
  const color = mexicoMode ? mexicoColor : positivityColor;
  return (
    <aside className="map-key" aria-label="Map key">
      <strong>
        {mexicoMode
          ? "Mexico — classified-case share"
          : "Influenza — test positivity"}{" "}
        (%)
      </strong>
      <div
        className="key-gradient"
        style={{
          background: `linear-gradient(to right,${[0, 20, 40, 60, 80, 100].map(color).join(",")})`,
        }}
      />
      <div className="key-ticks">
        <span>0</span>
        <span>50</span>
        <span>100%</span>
      </div>
      <span className="key-unavailable">
        <i /> {mexicoMode ? "No data / outside Mexico" : "No data"}
      </span>
    </aside>
  );
}
