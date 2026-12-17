export default function SelectionCard({
  name,
  value,
  formattedValue,
  explanation,
  status,
  onLearnMore,
}) {
  return (
    <section
      className={`selection-card${name ? "" : " selection-card-empty"}${status ? " selection-card-with-status" : ""}`}
      aria-label="Selected area"
      aria-live="polite"
    >
      {name && (
        <>
          <h2>{name}</h2>
          <p className="selection-percentage">
            {formattedValue ??
              (Number.isFinite(value) ? `${value.toFixed(2)}%` : "No data")}
          </p>
          {explanation && (
            <p className="selection-explanation">{explanation}</p>
          )}
        </>
      )}
      {!name && <p className="selection-hint">Select a country or state</p>}
      {status && <p className="selection-status">{status}</p>}
      {onLearnMore && (
        <button type="button" onClick={onLearnMore}>
          Learn more
        </button>
      )}
    </section>
  );
}
