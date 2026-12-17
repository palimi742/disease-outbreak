import DiseaseSearch from "./DiseaseSearch";
import ScrambleText from "./ScrambleText";
import { diseases } from "../config/diseases";

export default function AppHeader({ onDiseaseSelect, selectedDisease }) {
  return (
    <header className="top-bar">
      <div className="brand">
        <h1>Outbreak Tracker</h1>
        <p className="active-disease" role="status" aria-live="polite">
          {selectedDisease ? (
            <>
              <span>Currently viewing:</span>
              <ScrambleText key={selectedDisease} text={selectedDisease} />
            </>
          ) : (
            "Choose a disease to begin"
          )}
        </p>
      </div>
      <DiseaseSearch
        diseases={diseases}
        selectedDisease={selectedDisease}
        onSelect={onDiseaseSelect}
      />
    </header>
  );
}
