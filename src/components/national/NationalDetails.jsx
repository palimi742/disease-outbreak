import { formatValue } from "../../lib/surveillance/catalog.js";
export default function NationalDetails({
  metric,
  regionalNote,
  period,
  source,
  observation,
  selectedArea,
}) {
  const parts = observation?.components;
  return (
    <section>
      <h3>{metric.name}</h3>
      <p>
        {selectedArea?.properties.name} —{" "}
        {observation?.status === "suppressed"
          ? "Suppressed"
          : formatValue(observation?.value, metric)}
      </p>
      <p>{period}</p>
      <p>
        {observation?.definition ??
          (observation
            ? metric.definition
            : "No usable report for this selection.")}
      </p>
      {parts && (
        <p>
          RSV detections — {parts.numerator.value}
          <br />
          Specimens processed for RSV — {parts.denominator.value}
        </p>
      )}
      <p>
        {regionalNote ??
          metric.coverage ??
          "Only national reports appear here."}{" "}
        Unreported locations remain blank. A reported zero does not establish
        absence of infection.
      </p>
      {source && (
        <p>
          <a href={source.landingUrl} target="_blank" rel="noreferrer">
            {source.publisher}
          </a>{" "}
          {source.attribution}
          {source.license?.url && (
            <>
              {" "}
              <a href={source.license.url} target="_blank" rel="noreferrer">
                {source.license.id}
              </a>
              .
            </>
          )}
        </p>
      )}
    </section>
  );
}
