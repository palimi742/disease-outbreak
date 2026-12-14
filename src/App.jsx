import { useState } from "react";
import DiseaseSearch from "./components/DiseaseSearch";
import Globe from "./components/Globe";

const diseases = ["Dengue", "Influenza", "Measles", "Cholera", "COVID-19"];

function App() {
  const [selectedDisease, setSelectedDisease] = useState("");
  return (
    <>
      <header className="top-bar">
        <div className="brand">
          <h1>Outbreak Tracker</h1>
          <p>Explore disease activity around the world.</p>
        </div>

        <DiseaseSearch diseases={diseases} onSelect={setSelectedDisease} />
      </header>

      <main>
        <p aria-live="polite">
          {selectedDisease
            ? `Selected disease: ${selectedDisease}`
            : "Choose a disease to begin."}
        </p>
        <Globe />
      </main>
    </>
  );
}
export default App;
