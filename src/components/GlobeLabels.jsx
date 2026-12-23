import {
  geoArea,
  geoBounds,
  geoCentroid,
  geoContains,
  geoDistance,
  geoPath,
} from "d3";

import { REGION_ZOOM_SCALE } from "../lib/globeAreas.js";

// Geographic anchors stay fixed as the globe rotates and zooms.
const landPositionCache = new WeakMap();

function getLandPosition(area) {
  if (landPositionCache.has(area)) return landPositionCache.get(area);

  const geometry = area.geometry;
  if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) {
    landPositionCache.set(area, null);
    return null;
  }

  const polygons =
    geometry.type === "MultiPolygon"
      ? geometry.coordinates.map((coordinates) => ({
          type: "Polygon",
          coordinates,
        }))
      : [geometry];

  if (!polygons.length) {
    landPositionCache.set(area, null);
    return null;
  }

  const mainland = polygons.reduce((largest, polygon) =>
    geoArea(polygon) > geoArea(largest) ? polygon : largest,
  );
  const center = geoCentroid(mainland);
  let position = null;

  if (center.every(Number.isFinite) && geoContains(mainland, center)) {
    position = center;
  } else if (center.every(Number.isFinite)) {
    // Handle curved landmasses whose centroids fall outside their borders.
    const [[west, south], [east, north]] = geoBounds(mainland);
    // Bounds can cross the antimeridian, as in Fiji.
    const longitudeSpan = east >= west ? east - west : east + 360 - west;
    let closestDistance = Infinity;
    const steps = 60;

    for (let row = 0; row < steps; row++) {
      for (let column = 0; column < steps; column++) {
        const longitude = west + ((column + 0.5) / steps) * longitudeSpan;
        const latitude = south + ((row + 0.5) / steps) * (north - south);
        const candidate = [((longitude + 540) % 360) - 180, latitude];
        if (!geoContains(mainland, candidate)) continue;

        const distance = geoDistance(candidate, center);
        if (distance < closestDistance) {
          closestDistance = distance;
          position = candidate;
        }
      }
    }
  }

  landPositionCache.set(area, position);
  return position;
}

export default function GlobeLabels({
  countries,
  regions,
  projection,
  scale,
  width,
  height,
  fontSize = 18,
}) {
  const path = geoPath(projection);
  const viewCenter = projection.invert([width / 2, height / 2]);

  const areas =
    scale >= REGION_ZOOM_SCALE
      ? [
          ...regions,
          ...countries.filter(
            (area) => !["840", "124", "484"].includes(String(area.id)),
          ),
        ]
      : countries;
  const occupiedLabels = [];

  const labels = areas.flatMap((area) => {
    const name = area.properties?.name;
    if (!name) return [];

    const location = getLandPosition(area);
    // Hide the label if no land position could be found.
    if (!location) return [];

    // Hide names on the back of the globe or near its edge.
    if (geoDistance(location, viewCenter) > Math.PI / 2 - 0.12) {
      return [];
    }

    const [x, y] = projection(location);

    if (x < 15 || x > width - 15 || y < 15 || y > height - 15) {
      return [];
    }

    const [[left, top], [right, bottom]] = path.bounds(area);
    const labelWidth = name.length * fontSize * 0.58 + fontSize;

    // Only show names when there is enough room.
    if (right - left < labelWidth || bottom - top < fontSize * 1.4) {
      return [];
    }

    const box = {
      left: x - labelWidth / 2,
      right: x + labelWidth / 2,
      top: y - fontSize * 0.75,
      bottom: y + fontSize * 0.75,
    };

    const overlaps = occupiedLabels.some(
      (other) =>
        box.left < other.right &&
        box.right > other.left &&
        box.top < other.bottom &&
        box.bottom > other.top,
    );

    if (overlaps) return [];

    occupiedLabels.push(box);

    return [{ id: area.id ?? name, name, x, y }];
  });

  return (
    <g aria-hidden="true" style={{ pointerEvents: "none", userSelect: "none" }}>
      {labels.map((label) => (
        <text
          key={label.id}
          x={label.x}
          y={label.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#ffffff"
          stroke="#202020"
          strokeWidth={fontSize * 0.12}
          strokeLinejoin="round"
          paintOrder="stroke"
          fontFamily="system-ui, sans-serif"
          fontSize={fontSize}
          fontWeight={400}
        >
          {label.name}
        </text>
      ))}
    </g>
  );
}
