import { useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import AppHeader from "./components/AppHeader";
import Globe from "./components/Globe";
import DataControls from "./components/influenza/DataControls";
import InfluenzaPanel from "./components/influenza/InfluenzaPanel";
import useInfluenzaData from "./hooks/useInfluenzaData";

function App() {
  const [selectedDisease, setSelectedDisease] = useState("Influenza");
  const [selectedRegion, setSelectedRegion] = useState(null);
  const data = useInfluenzaData(selectedDisease, selectedRegion);

  return (
    <div className="app">
      <AppHeader onDiseaseSelect={setSelectedDisease} />
      <DataControls
        selectedDisease={selectedDisease}
        enabled={data.enabled}
        weeks={data.weeks}
        week={data.week}
        onWeekChange={data.setWeek}
        source={data.source}
        onSourceChange={data.setSource}
        validCount={data.validCount}
      />
      <main>
        <Globe
          selectedRegion={selectedRegion}
          onRegionSelect={setSelectedRegion}
          observations={data.observations}
          influenzaEnabled={data.enabled}
        />
        {data.enabled && (
          <InfluenzaPanel
            selectedRegion={selectedRegion}
            observation={data.selectedObservation}
            sourceUrl={data.sourceUrl}
          />
        )}
      </main>
      <Analytics />
    </div>
  );
}
export default App;
