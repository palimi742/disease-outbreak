import { hhsPathogens } from "./lib/surveillance/nationalCatalog.js";
import useDataset from "./hooks/useDataset.js";
import useDiseaseView from "./hooks/useDiseaseView.js";
import { emptyGlobe } from "./lib/views/diseaseView.js";
import { Analytics } from "@vercel/analytics/react";
import { useRef, useState } from "react";
import LocationSearch from "./components/explorer/LocationSearch";
import GitHubLink from "./components/explorer/GitHubLink";
import AppHeader from "./components/AppHeader";
import Globe from "./components/Globe";
import SelectionCard from "./components/explorer/SelectionCard";
import MapKey from "./components/explorer/MapKey";
import LearnMoreDialog from "./components/explorer/LearnMoreDialog";
import "./components/explorer/Explorer.css";

function App() {
  const globeRef = useRef(null);
  const catalog = useDataset("diseaseCatalog");
  const [selectedDiseaseId, setSelectedDiseaseId] = useState(null);
  const selectedDisease = catalog.data?.diseases.find(
    ({ id }) => id === selectedDiseaseId,
  );
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const [regionalScope, setRegionalScope] = useState(null);
  const view = useDiseaseView(
    selectedDisease,
    selectedRegion,
    learnMoreOpen,
    regionalScope,
  );

  return (
    <div className="app">
      <AppHeader
        catalog={catalog}
        selectedDisease={selectedDisease}
        onDiseaseSelect={(id) => {
          if (!catalog.data?.diseases.some((entry) => entry.id === id)) return;
          // Retain selections only across compatible US reporting geographies.
          const regionalUS =
            selectedRegion?.properties.adm0_a3 === "USA" &&
            (selectedRegion.properties.hhsRegion ||
              selectedRegion.properties.iso_3166_2);
          if (
            regionalUS &&
            Boolean(selectedRegion.properties.hhsRegion) !==
              Object.values(hhsPathogens).includes(id)
          )
            setSelectedRegion(null);
          setSelectedDiseaseId(id);
          setLearnMoreOpen(false);
        }}
      />
      <main
        aria-label="Disease globe explorer"
        aria-busy={Boolean(view && !view.ready && !view.error)}
      >
        <Globe
          ref={globeRef}
          selectedRegion={selectedRegion}
          onRegionSelect={setSelectedRegion}
          onRegionalScopeChange={setRegionalScope}
          {...(view?.globe ?? emptyGlobe)}
        />
        <LocationSearch
          key={selectedDiseaseId}
          areas={view?.searchAreas}
          reported={view?.reported}
          coverage={view?.coverage}
          onSelect={(area) => {
            setSelectedRegion(area);
            globeRef.current?.focusArea(area);
          }}
        />
        <GitHubLink />
        {view ? (
          <>
            <SelectionCard
              name={selectedRegion?.properties.name}
              {...view.selection}
              onLearnMore={() => setLearnMoreOpen(true)}
            />
            <MapKey {...view.legend} />
          </>
        ) : (
          <SelectionCard
            name={selectedRegion?.properties.name}
            status={
              selectedDisease
                ? `A map view for ${selectedDisease.name} is not available in this version.`
                : "Choose a disease to view reported data."
            }
          />
        )}
      </main>
      <Analytics />
      {view && (
        <LearnMoreDialog
          open={learnMoreOpen}
          onClose={() => setLearnMoreOpen(false)}
          {...view.details}
        />
      )}
    </div>
  );
}
export default App;
