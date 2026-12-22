import { useState } from "react";
import { searchAreas } from "../../lib/globeAreas";

import { searchLocations } from "../../lib/locationSearch";

export default function LocationSearch({ onSelect }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const matches = searchLocations(searchAreas, query);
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
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
          }
          if (event.key === "Enter" && open && matches[0]) {
            event.preventDefault();
            select(matches[0]);
          }
        }}
      />
      {open && query.trim() && (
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
