import { useRef, useState } from "react";
import { searchDiseases } from "../lib/diseaseCatalogData.js";
import "./css/DiseaseSearch.css";

function DiseaseSearch({ catalog, onSelect, selectedDiseaseId }) {
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ready = catalog.status === "ready";
  const loading = catalog.status === "idle" || catalog.status === "loading";
  const diseases = ready ? catalog.data.diseases : [];
  const matches = searchDiseases(diseases, query);

  function selectDisease(id) {
    onSelect(id);
    inputRef.current?.focus();
    setQuery("");
    setOpen(false);
  }
  return (
    <section
      className="disease-search"
      aria-label="Disease Search"
      aria-busy={loading}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor="disease-search">Find a disease</label>
      <input
        ref={inputRef}
        id="disease-search"
        type="search"
        placeholder="Search diseases to change the map"
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
          }
          if (event.key === "Enter" && open && matches[0]) {
            event.preventDefault();
            selectDisease(matches[0].id);
          }
        }}
      />
      {loading && (
        <p className="disease-search-status" role="status">
          Loading diseases…
        </p>
      )}
      {catalog.status === "error" && (
        <div className="disease-search-status" role="status">
          Could not load available diseases.
          <button type="button" onClick={catalog.retry}>
            Retry
          </button>
        </div>
      )}
      {ready && diseases.length === 0 && (
        <p className="disease-search-status" role="status">
          No published diseases available.
        </p>
      )}
      {ready && diseases.length > 0 && open && (
        <ul className="search-results" aria-label="Matching diseases">
          {matches.map((disease) => (
            <li key={disease.id}>
              <button
                type="button"
                aria-pressed={disease.id === selectedDiseaseId}
                onClick={() => selectDisease(disease.id)}
              >
                <span>{disease.name}</span>
                {disease.id === selectedDiseaseId && (
                  <span className="disease-selected-label">Selected</span>
                )}
              </button>
            </li>
          ))}
          {matches.length === 0 && <li role="status">No matching diseases.</li>}
        </ul>
      )}
    </section>
  );
}
export default DiseaseSearch;
