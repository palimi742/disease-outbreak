import { useState } from "react";
import { searchAreas } from "../../lib/globeAreas";

import { searchLocations } from "../../lib/locationSearch";

export default function LocationSearch({
  onSelect,
  areas = searchAreas,
  reported,
  coverage,
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [browse, setBrowse] = useState(null);
  const matches =
    browse === "regions"
      ? (reported ?? [])
      : open
        ? searchLocations(areas, query, 40)
        : [];
  const hasReport = new Set(reported?.map((area) => area.id));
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
        onFocus={() => {
          setBrowse(null);
          setOpen(true);
        }}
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
      <div className="coverage-buttons">
        {coverage && (
          <button
            type="button"
            className="browse-reports"
            aria-expanded={open && browse === "world"}
            onClick={() => {
              setOpen(!(open && browse === "world"));
              setBrowse("world");
            }}
          >
            By continent
          </button>
        )}
        {reported?.length > 0 && (
          <button
            className="browse-reports"
            type="button"
            aria-expanded={open && browse === "regions"}
            onClick={() => {
              setOpen(!(open && browse === "regions"));
              setBrowse("regions");
            }}
          >
            {reported.length} regional reports
          </button>
        )}
      </div>
      {open && browse === "world" && (
        <div className="location-results coverage-menu">
          {coverage.map(({ name, countries }) => (
            <details key={name}>
              <summary>
                {name}
                <span>
                  {countries.filter((c) => c.national || c.regional).length} /{" "}
                  {countries.length} with reports
                </span>
              </summary>
              {countries.map(({ area, national, regional }) => (
                <button
                  type="button"
                  key={area.id}
                  onClick={() => select(area)}
                >
                  {area.properties.name}
                  <span>
                    {[
                      national && "National",
                      regional > 0 && regional + " regional",
                    ]
                      .filter(Boolean)
                      .join(" and ") || "No reports"}
                  </span>
                </button>
              ))}
            </details>
          ))}
        </div>
      )}
      {open && browse !== "world" && (browse || query.trim()) && (
        <ul className="location-results">
          {matches.map((area) => (
            <li key={area.id}>
              <button type="button" onClick={() => select(area)}>
                {area.properties.name}
                <span>
                  {area.properties.countryName ??
                    area.properties.adm0_a3 ??
                    "Country"}
                  {hasReport.has(area.id) ? " — Report available" : ""}
                </span>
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
