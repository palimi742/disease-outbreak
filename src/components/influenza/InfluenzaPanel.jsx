import "./InfluenzaPanel.css";
import PositivityLegend from "./PositivityLegend";
import CountryDetails from "./CountryDetails";

export default function InfluenzaPanel({
  selectedRegion,
  observation,
  sourceUrl,
}) {
  return (
    <aside className="data-panel" aria-label="Influenza legend and details">
      <PositivityLegend />
      <CountryDetails
        selectedRegion={selectedRegion}
        observation={observation}
      />
      <p>
        Positivity among surveillance specimens; testing practices vary by
        country.
      </p>
      <a href={sourceUrl} target="_blank" rel="noreferrer">
        Source: WHO FluNet
      </a>
    </aside>
  );
}
