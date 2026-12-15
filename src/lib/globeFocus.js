import { geoCentroid, geoOrthographic, geoPath } from "d3";

// Fit the selected geometry around its geographic center with room to spare.
export function focusForArea(area, width = 850, height = 850) {
  const [longitude, latitude] = geoCentroid(area);
  if (![longitude, latitude].every(Number.isFinite)) return null;
  const rotation = [-longitude, -latitude, 0];
  const projection = geoOrthographic()
    .translate([0, 0])
    .scale(1)
    .rotate(rotation);
  const [[left, top], [right, bottom]] = geoPath(projection).bounds(area);
  const extent = Math.max(
    (right - left) / (width * 0.6),
    (bottom - top) / (height * 0.6),
  );
  if (!Number.isFinite(extent) || extent <= 0) return null;
  return { rotation, scale: Math.max(390, Math.min(5000, 1 / extent)) };
}
