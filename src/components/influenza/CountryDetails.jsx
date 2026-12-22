import {
  countryCodeFor,
  hasPositivity,
  nationalObservationLabel,
} from "../../lib/influenza";

export default function CountryDetails({
  selectedRegion,
  observation: selected,
}) {
  if (!selectedRegion) return null;
  return (
    <section aria-live="polite">
      <h2>{selectedRegion.properties.name}</h2>
      {selectedRegion.properties.adm0_a3 && (
        <p>
          National data for{" "}
          {selected?.countryName ?? countryCodeFor(selectedRegion)};
          state/province test positivity unavailable.
        </p>
      )}
      {hasPositivity(selected) ? (
        <>
          <strong className="positivity-value">
            {selected.positivity.toFixed(2)}%
          </strong>
          <p>
            {selected.countryName} — {nationalObservationLabel(selected)}
          </p>
          {selected.fallbackReason && (
            <p>
              Requested WHO week starting {selected.requestedWeek} (
              {selected.requestedSource}).
              {selected.fallbackReason === "latest_available_national"
                ? " No usable national value for that week; using the latest available observation on or before it."
                : " Selected surveillance source unavailable; using another source for the same week."}
            </p>
          )}
          <p>
            {selected.detections.toLocaleString()} positive /{" "}
            {selected.denominatorValue.toLocaleString()}{" "}
            {selected.denominatorMethod === "positive_plus_negative"
              ? "positive + negative results"
              : "processed specimens (fallback)"}
          </p>
          {selected.denominatorMismatch && (
            <p>Reported results total differs from processed specimens.</p>
          )}
        </>
      ) : (
        <p>
          No usable value for this week/source.
          {selected && ` Status: ${selected.status.replaceAll("_", " ")}.`}
        </p>
      )}
    </section>
  );
}
