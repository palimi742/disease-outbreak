import DiseaseSearch from "./DiseaseSearch";
import ScrambleText from "./ScrambleText";

export default function AppHeader({
  catalog,
  onDiseaseSelect,
  selectedDisease,
}) {
  return (
    <header className="top-bar">
      <div className="brand">
        <h1>Outbreak Tracker</h1>
        <p className="active-disease" role="status" aria-live="polite">
          {selectedDisease ? (
            <>
              <span>Currently viewing:</span>
              <ScrambleText
                key={selectedDisease.id}
                text={selectedDisease.name}
              />
            </>
          ) : (
            "Choose a disease to begin"
          )}
        </p>
      </div>
      <DiseaseSearch
        catalog={catalog}
        selectedDiseaseId={selectedDisease?.id}
        onSelect={onDiseaseSelect}
      />
    </header>
  );
}
