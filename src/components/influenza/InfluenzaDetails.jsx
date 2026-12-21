import InfluenzaPanel from "./InfluenzaPanel";
import MexicoControls from "../mexico/MexicoControls";
import MexicoPanel from "../mexico/MexicoPanel";
import { formatDate } from "../../lib/formatDate";
import "./DataControls.css";

export default function InfluenzaDetails({
  mexicoMode,
  mexico,
  data,
  selectedRegion,
  selectedObservation,
  isRegionalData,
  nationalFallback,
}) {
  if (mexicoMode) {
    return (
      <>
        <MexicoControls data={mexico} />
        <MexicoPanel data={mexico} selectedRegion={selectedRegion} />
      </>
    );
  }
  return (
    <>
      <section className="automatic-data-notes">
        <h3>Latest broadly reported data</h3>
        <p>
          US state and Canadian provincial values are applied automatically.
          Where regional values are unavailable, WHO national observations are
          used, with their actual date and source shown below.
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
          For each source, we select the newest week reaching at least 90% of
          its best country/state coverage across the last 12 available weeks.
          This is an app heuristic, not an official assessment of completeness.
        </p>
        <p>
          These are the latest suitable observations in the downloaded
          snapshots. Refreshing the underlying sources is not yet automated.
          Countries and sources can cover different dates; the map is not a
          synchronized real-time comparison.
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
  );
}
