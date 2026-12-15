import { positivityColor } from "../../lib/influenza";

export default function PositivityLegend({ regionalEnabled }) {
  return (
    <>
      <strong>Influenza test positivity (%)</strong>
      <div
        className="positivity-gradient"
        style={{
          background: `linear-gradient(to right, ${[0, 20, 40, 60, 80, 100].map(positivityColor).join(", ")})`,
        }}
      />
      <div className="legend-ticks">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
      <p>
        <span className="no-data-swatch" /> Gray: unavailable for this
        week/source
      </p>
      <p>
        {regionalEnabled
          ? "Enabled US states and Canadian provinces/territories use regional observations. Unavailable regional values use labeled WHO national data when available; otherwise gray."
          : "States and provinces share their national value."}
      </p>
      <p>
        National fallback: selected week first, then latest usable week on or
        before it. Actual WHO date and source appear in the tooltip and details.
      </p>
    </>
  );
}
