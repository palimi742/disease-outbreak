import GlobalDengueDetails from "../dengue/GlobalDengueDetails.jsx";
import "../influenza/DataControls.css";
import { useEffect, useRef } from "react";
import MetricSelector from "../influenza/MetricSelector";
import InfluenzaPanel from "../influenza/InfluenzaPanel";
import MexicoControls from "../mexico/MexicoControls";
import MexicoPanel from "../mexico/MexicoPanel";
import { formatDate } from "../../lib/formatDate";

export default function LearnMoreDialog({
  open,
  loadState,
  dengue,
  dengueObservation,
  onClose,
  metric,
  onMetricChange,
  mexicoMode,
  mexico,
  data,
  selectedRegion,
  selectedObservation,
  isRegionalData,
  nationalFallback,
}) {
  const ref = useRef(null);
  useEffect(() => {
    if (open && !ref.current.open) ref.current.showModal();
    else if (!open && ref.current.open) ref.current.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="learn-more-dialog"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="learn-more-title"
    >
      <header className="learn-more-header">
        <h2 id="learn-more-title">About this data</h2>
        <button type="button" onClick={onClose} aria-label="Close data details">
          Close
        </button>
      </header>
      <div className="learn-more-body">
        {!dengue && (
          <MetricSelector metric={metric} onMetricChange={onMetricChange} />
        )}
        {loadState?.error ? (
          <section role="alert">
            <p>
              Could not load the selected data. Check your connection and try
              again.
            </p>
            <button type="button" onClick={loadState.retry}>
              Retry loading data
            </button>
          </section>
        ) : loadState?.loading ? (
          <p role="status">Loading source details…</p>
        ) : dengue ? (
          <GlobalDengueDetails
            data={dengue}
            observation={dengueObservation}
            selectedArea={selectedRegion}
          />
        ) : mexicoMode ? (
          <>
            <MexicoControls data={mexico} />
            <MexicoPanel data={mexico} selectedRegion={selectedRegion} />
          </>
        ) : (
          <>
            <section className="automatic-data-notes">
              <h3>Latest broadly reported data</h3>
              <p>
                US state and Canadian provincial values are applied
                automatically. Where regional values are unavailable, WHO
                national observations are used, with their actual date and
                source shown below.
              </p>
              <dl>
                <dt>WHO reporting week starting</dt>
                <dd>{formatDate(data.week)}</dd>
                <dt>CDC week ending</dt>
                <dd>{formatDate(data.cdcWeek)}</dd>
                <dt>PHAC week ending</dt>
                <dd>{formatDate(data.phacWeek)}</dd>
              </dl>
              <p>
                For each source, we select the newest week reaching at least 90%
                of its best country/state coverage across the last 12 available
                weeks. This is an app heuristic, not an official assessment of
                completeness.
              </p>
              <p>
                These are the latest suitable observations in the downloaded
                snapshots. Refreshing the underlying sources is not yet
                automated. Countries and sources can cover different dates; the
                map is not a synchronized real-time comparison.
              </p>
            </section>
            <InfluenzaPanel
              selectedRegion={selectedRegion}
              observation={selectedObservation}
              isRegionalData={isRegionalData}
              nationalFallback={nationalFallback}
              regionalEnabled={true}
              sourceUrl={data.sourceUrl}
            />
          </>
        )}
      </div>
    </dialog>
  );
}
