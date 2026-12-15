import "./InfluenzaPanel.css";
import PositivityLegend from "./PositivityLegend";
import RegionalDetails from "./RegionalDetails";
import CountryDetails from "./CountryDetails";

export default function InfluenzaPanel({
  selectedRegion,
  observation,
  sourceUrl,
  isRegionalData,
  nationalFallback,
  regionalEnabled,
}) {
  return (
    <aside className="data-panel" aria-label="Influenza legend and details">
      <PositivityLegend regionalEnabled={regionalEnabled} />
      {nationalFallback && (
        <p>
          Regional data unavailable or incomplete. Showing WHO national data
          when available. The observation date and surveillance source are shown
          below.
        </p>
      )}
      {isRegionalData ? (
        <RegionalDetails
          selectedRegion={selectedRegion}
          observation={observation}
        />
      ) : (
        <CountryDetails
          selectedRegion={selectedRegion}
          observation={observation}
        />
      )}
      {regionalEnabled && (
        <p>
          Enabled US states: CDC clinical labs. Enabled Canadian
          provinces/territories: PHAC FluWatch+. Elsewhere: WHO national
          observations, with dated fallbacks where needed. Testing systems and
          reporting periods differ; colors do not rank population infection
          risk.
        </p>
      )}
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
