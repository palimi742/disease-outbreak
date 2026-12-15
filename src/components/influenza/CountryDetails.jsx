import { countryCodeFor, hasPositivity } from "../../lib/influenza";
import { surveillanceSources as sources } from "../../config/diseases";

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
          state/province figures unavailable.
        </p>
      )}
      {hasPositivity(selected) ? (
        <>
          <strong className="positivity-value">
            {selected.positivity.toFixed(2)}%
          </strong>
          <p>
            {selected.countryName} · {sources[selected.surveillanceSource]} ·{" "}
            {selected.weekStart}
          </p>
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
