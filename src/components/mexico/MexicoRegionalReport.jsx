import MexicoControls from "./MexicoControls";
import MexicoPanel from "./MexicoPanel";

export default function MexicoRegionalReport({
  data,
  loadState,
  selectedRegion,
}) {
  return (
    <section
      className="mexico-regional-report"
      aria-label="Additional Mexico state report"
    >
      <h3>Additional Mexico state report</h3>
      <p>
        This report measures the share of classified USMER cases confirmed as
        influenza in {selectedRegion.properties.name}. It is a different
        measurement from the test positivity shown on the globe. Changing the
        report week or patient setting does not change the globe.
      </p>
      {data.periods.length > 0 && <MexicoControls data={data} />}
      {loadState.error ? (
        <section role="alert">
          <p>Could not load the Mexico state report.</p>
          <button type="button" onClick={loadState.retry}>
            Retry Mexico report
          </button>
        </section>
      ) : loadState.loading ? (
        <p role="status">Loading Mexico state report…</p>
      ) : (
        <MexicoPanel data={data} selectedRegion={selectedRegion} />
      )}
    </section>
  );
}
