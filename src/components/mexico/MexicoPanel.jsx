import "../influenza/InfluenzaPanel.css";
import MexicoLegend from "./MexicoLegend";
import MexicoDetails from "./MexicoDetails";
import { formatDate } from "../../lib/formatDate";

export default function MexicoPanel({ data, selectedRegion }) {
  return (
    <aside
      className="data-panel"
      aria-label="Mexico classified-case metric details"
    >
      <MexicoLegend />
      <MexicoDetails
        area={selectedRegion}
        observation={data.selectedObservation}
        breakdown={data.breakdown}
        patientSetting={data.patientSetting}
      />
      <p>
        USMER surveillance targets 10% of mild/outpatient suspected cases and
        100% of severe/hospitalized cases, with exceptions. These are not
        population-random samples. Laboratory pathways vary.
      </p>
      <p>
        DGE snapshot: {formatDate(data.source.snapshotDate)}. All onset weeks
        are provisional; recent weeks may have incomplete results.
      </p>
      <a href={data.source.url} target="_blank" rel="noreferrer">
        Source: Mexico DGE / SISVER
      </a>
    </aside>
  );
}
