export default function CdcControls({ data }) {
  return (
    <section className="data-controls" aria-label="CDC state data controls">
      <label>
        <input
          type="checkbox"
          checked={data.showStates}
          onChange={(event) => data.setShowStates(event.target.checked)}
        />{" "}
        US state values · CDC clinical labs
      </label>
      {data.showStates && (
        <>
          <label>
            CDC week{" "}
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
            {data.validCount} states with usable data · Sunday–Saturday;
            selected separately from WHO week
          </span>
        </>
      )}
    </section>
  );
}
