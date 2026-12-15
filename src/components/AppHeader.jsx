import DiseaseSearch from "./DiseaseSearch";
import { diseases } from "../config/diseases";

export default function AppHeader({ onDiseaseSelect }) {
  return (
    <header className="top-bar">
      <div className="brand">
        <h1>Outbreak Tracker</h1>
        <p>Explore disease activity around the world.</p>
      </div>
      <DiseaseSearch diseases={diseases} onSelect={onDiseaseSelect} />
    </header>
  );
}
