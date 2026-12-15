import { Analytics } from "@vercel/analytics/react";
import { useRef, useState } from "react";
import LocationSearch from "./components/explorer/LocationSearch";
import GitHubLink from "./components/explorer/GitHubLink";
import AppHeader from "./components/AppHeader";
import Globe from "./components/Globe";
import SelectionCard from "./components/explorer/SelectionCard";
import MapKey from "./components/explorer/MapKey";
import LearnMoreDialog from "./components/explorer/LearnMoreDialog";
import useAutomaticInfluenzaData from "./hooks/useAutomaticInfluenzaData";
import useMexicoInfluenzaData from "./hooks/useMexicoInfluenzaData";
import { observationForArea, hasPositivity } from "./lib/influenza";
import {
  mexicoAreaColor,
  mexicoAreaDescription,
  hasClassifiedShare,
} from "./lib/mexicoInfluenza";
import "./components/explorer/Explorer.css";

function App() {
  const globeRef = useRef(null);
  const [selectedDisease, setSelectedDisease] = useState("Influenza");
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [metric, setMetric] = useState("positivity");
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const enabled = selectedDisease === "Influenza";
  const data = useAutomaticInfluenzaData(enabled);
  const mexico = useMexicoInfluenzaData(selectedRegion);
  const mexicoMode = enabled && metric === "mexico_classified_share";
  const selectedObservation = observationForArea(
    selectedRegion,
    data.observations,
    data.regionalObservations,
    data.regionalCountries,
  );
  const isRegionalData = selectedObservation?.areaId != null;
  const nationalFallback =
    data.regionalCountries.has(selectedRegion?.properties.adm0_a3) &&
    !isRegionalData;
  const value = mexicoMode
    ? hasClassifiedShare(mexico.selectedObservation)
      ? mexico.selectedObservation.value
      : null
    : hasPositivity(selectedObservation)
      ? selectedObservation.positivity
      : null;
  const explanation = Number.isFinite(value)
    ? mexicoMode
      ? "The share of confirmed-or-negative USMER cases classified as influenza, for the selected patient setting and onset week. This is not the share of residents infected."
      : `The share of reported surveillance specimens positive for influenza${!isRegionalData && selectedRegion?.properties.adm0_a3 ? `, using national data for ${selectedObservation.countryName}` : ""}. This is not the share of residents infected.`
    : null;

  return (
    <div className="app">
      <AppHeader onDiseaseSelect={setSelectedDisease} />
      <main aria-label="Disease globe explorer">
        <Globe
          ref={globeRef}
          selectedRegion={selectedRegion}
          onRegionSelect={setSelectedRegion}
          observations={data.observations}
          influenzaEnabled={enabled}
          regionalObservations={data.regionalObservations}
          regionalEnabled={data.regionalCountries}
          getAreaColor={
            mexicoMode
              ? (area) => mexicoAreaColor(area, mexico.observations)
              : undefined
          }
          getAreaDescription={
            mexicoMode
              ? (area) =>
                  mexicoAreaDescription(
                    area,
                    mexico.observations,
                    mexico.source.snapshotDate,
                  )
              : undefined
          }
        />
        <LocationSearch
          onSelect={(area) => {
            setSelectedRegion(area);
            globeRef.current?.focusArea(area);
          }}
        />
        <GitHubLink />
        {enabled ? (
          <>
            <SelectionCard
              name={selectedRegion?.properties.name}
              value={value}
              explanation={explanation}
              onLearnMore={() => setLearnMoreOpen(true)}
            />
            <MapKey mexicoMode={mexicoMode} />
          </>
        ) : (
          <p className="disease-status">
            {selectedDisease}: data not connected yet.
          </p>
        )}
      </main>
      <Analytics />
      <LearnMoreDialog
        open={learnMoreOpen}
        onClose={() => setLearnMoreOpen(false)}
        metric={metric}
        onMetricChange={setMetric}
        mexicoMode={mexicoMode}
        mexico={mexico}
        data={data}
        selectedRegion={selectedRegion}
        selectedObservation={selectedObservation}
        isRegionalData={isRegionalData}
        nationalFallback={nationalFallback}
      />
    </div>
  );
}
export default App;
