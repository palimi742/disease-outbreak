import { useState } from "react";
import { searchAreas } from "../../lib/globeAreas";

const normalize = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function LocationSearch({ onSelect }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const term = normalize(query.trim());
  const matches = term
    ? searchAreas
        .filter((area) => normalize(area.properties.name).includes(term))
        .slice(0, 8)
    : [];
  function select(area) {
    onSelect(area);
    setQuery(area.properties.name);
    setOpen(false);
  }
  return (
    <section
      className="location-search"
      aria-label="Location search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor="location-search">Find a location</label>
      <input
        id="location-search"
        type="search"
        placeholder="Country, state or province"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "Enter" && open && matches[0]) {
            event.preventDefault();
            select(matches[0]);
          }
        }}
      />
      {open && term && (
        <ul className="location-results">
          {matches.map((area) => (
            <li key={area.id}>
              <button type="button" onClick={() => select(area)}>
                {area.properties.name}
                <span>{area.properties.adm0_a3 ?? "Country"}</span>
              </button>
            </li>
          ))}
          {!matches.length && (
            <li className="location-no-results">No matching locations.</li>
          )}
        </ul>
      )}
    </section>
  );
}
