import { useState } from "react";
import "./css/DiseaseSearch.css";

function DiseaseSearch({ diseases, onSelect }) {
  const [query, setQuery] = useState("");
  const matches = diseases.filter((diseases) =>
    diseases.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function selectDisease(disease) {
    onSelect(disease);
    setQuery("");
  }
  return (
    <section className="disease-search" aria-label="Disease Search">
      <label htmlFor="disease-search">Find a disease</label>
      <input
        id="disease-search"
        type="search"
        placeholder="Try covid or influenza"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {query.trim() !== "" && (
        <ul className="search-results">
          {matches.map((disease) => (
            <li key={disease}>
              <button type="button" onClick={() => selectDisease(disease)}>
                {disease}
              </button>
            </li>
          ))}
          {matches.length === 0 && <li>No matching diseases.</li>}
        </ul>
      )}
    </section>
  );
}
export default DiseaseSearch;
