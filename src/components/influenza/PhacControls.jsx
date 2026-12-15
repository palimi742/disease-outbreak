export default function PhacControls({ data }) {
  return (
    <section
      className="data-controls"
      aria-label="PHAC provincial data controls"
    >
      <label>
        <input
          type="checkbox"
          checked={data.showRegions}
          onChange={(event) => data.setShowRegions(event.target.checked)}
        />{" "}
        Canadian provincial values · PHAC FluWatch+
      </label>
      {data.showRegions && (
        <>
          <label>
            PHAC week{" "}
            <select
              value={data.periodEnd}
              onChange={(event) => data.setPeriodEnd(event.target.value)}
            >
              {[...data.periods].reverse().map((period) => (
                <option key={period.periodEnd} value={period.periodEnd}>
                  {period.periodStart} – {period.periodEnd}
                </option>
              ))}
            </select>
          </label>
          <span aria-live="polite">
            {data.validCount} provinces/territories with usable data ·
            Sunday–Saturday; selected separately from WHO week
          </span>
        </>
      )}
    </section>
  );
}
