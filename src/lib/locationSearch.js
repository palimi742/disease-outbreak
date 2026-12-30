const normalize = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

function matchRank(name, term) {
  if (name === term) return 0;
  if (name.startsWith(term)) return 1;

  // Match the start of a later word before a match inside a word.
  let index = name.indexOf(term);
  if (index === -1) return Infinity;
  while (index !== -1) {
    if (!/[\p{L}\p{N}]/u.test(name[index - 1])) return 2;
    index = name.indexOf(term, index + 1);
  }
  return 3;
}

export function searchLocations(areas, query, limit = 8) {
  const term = normalize(query);
  if (!term) return [];

  return areas
    .map((area) => {
      const name = normalize(area.properties.name);
      const parent = area.properties.countryName;
      const rank = matchRank(name, term);
      if (!parent || rank === 0) return { area, name, rank };
      const qualified = normalize(area.properties.name + " " + parent);
      return {
        area,
        name,
        rank: Math.min(
          rank,
          matchRank(qualified, term),
          normalize(parent).startsWith(term) ? 3 : Infinity,
        ),
      };
    })
    .filter(({ rank }) => Number.isFinite(rank))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ area }) => area);
}
