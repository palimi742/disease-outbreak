import { hasPositivity } from "../../lib/influenza";

export default function RegionalDetails({ selectedRegion, observation }) {
  if (!selectedRegion || !observation) return null;
  return (
    <section aria-live="polite">
      <h2>{selectedRegion.properties.name}</h2>
      <p>
        {observation.geographyLevel ?? "State"}-level data ·{" "}
        {observation.sourceName}
      </p>
      <p>
        {observation.periodStart} – {observation.periodEnd} ·{" "}
        {observation.weekSystem} week {observation.week}, {observation.year}
      </p>
      {hasPositivity(observation) && (
        <>
          <strong className="positivity-value">
            {observation.positivity.toFixed(2)}%
          </strong>
          <p>
            {observation.detections.toLocaleString()} influenza detections /{" "}
            {observation.tested.toLocaleString()} tested specimens
          </p>
          {observation.tested < 100 && (
            <p>Small sample: fewer than 100 specimens tested.</p>
          )}
        </>
      )}
      <a href={observation.sourceUrl} target="_blank" rel="noreferrer">
        Source: {observation.sourceName}
      </a>
    </section>
  );
}
