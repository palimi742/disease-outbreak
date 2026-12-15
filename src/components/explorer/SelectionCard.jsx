export default function SelectionCard({
  name,
  value,
  explanation,
  onLearnMore,
}) {
  return (
    <section
      className={`selection-card${name ? "" : " selection-card-empty"}`}
      aria-label="Selected area"
      aria-live="polite"
    >
      {name && (
        <>
          <h2>{name}</h2>
          <p className="selection-percentage">
            {Number.isFinite(value) ? `${value.toFixed(2)}%` : "No data"}
          </p>
          {explanation && (
            <p className="selection-explanation">{explanation}</p>
          )}
        </>
      )}
      {!name && <p className="selection-hint">Select a country or state</p>}
      <button type="button" onClick={onLearnMore}>
        Learn more
      </button>
    </section>
  );
}
