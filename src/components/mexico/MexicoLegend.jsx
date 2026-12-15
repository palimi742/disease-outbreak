import { mexicoColor } from "../../lib/mexicoInfluenza";

export default function MexicoLegend() {
  return (
    <>
      <strong>Influenza-confirmed share of classified USMER cases (%)</strong>
      <div
        className="positivity-gradient"
        style={{
          background: `linear-gradient(to right, ${[0, 20, 40, 60, 80, 100].map(mexicoColor).join(", ")})`,
        }}
      />
      <div className="legend-ticks">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
      <p>
        Confirmed ÷ (confirmed + negative classifications). Not verified
        specimen test positivity or population infection prevalence.
      </p>
      <p>
        <span className="no-data-swatch" /> Gray: no classified cases or outside
        Mexico. National test positivity is not substituted into this metric.
      </p>
    </>
  );
}
