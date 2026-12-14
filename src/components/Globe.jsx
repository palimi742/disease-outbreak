import { geoOrthographic, geoPath } from "d3";
import { feature } from "topojson-client";
import world from "../data/countries-110m.json";
import { useRef, useState } from "react";
const countries = feature(world, world.objects.countries).features;

function Globe() {
  const width = 850;
  const height = 850;

  const [rotation, setRotation] = useState([0, 0, 0]);
  // Remembers the starting position of a drag without triggering a render.
  const dragStart = useRef(null);
  const [scale, setScale] = useState(390);
  function handleWheel(event) {
    setScale((currentScale) => {
      // Scroll up to enlarge the globe; scroll down to shrink it.
      const nextScale = currentScale - event.deltaY * 0.2;

      // Keep the radius between 200 and 1000 drawing units.
      return Math.max(200, Math.min(1000, nextScale));
    });
  }

  const projection = geoOrthographic()
    .translate([width / 2, height / 2])
    .scale(scale)
    .rotate(rotation);
  const path = geoPath(projection);
  // Converts geographic data into SVG drawing instructions using our projection.

  function handlePointerDown(event) {
    //Only begin to drag with the primary pointer and left mouse button.
    if (!event.isPrimary || event.button !== 0) return;

    dragStart.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      rotation: [...rotation],
    };
    // Continue receiving movement even if the pointer leaves the SVG.
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function handlePointerMove(event) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;

    const distanceX = event.clientX - start.x;
    const distanceY = event.clientY - start.y;

    // Convert movement in screen pixels into rotation in degrees.
    const sensitivity = 0.3;
    setRotation([
      start.rotation[0] + distanceX * sensitivity,
      Math.max(-90, Math.min(90, start.rotation[1] - distanceY * sensitivity)),
      0,
    ]);
  }
  function handlePointerUp(event) {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    dragStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <svg
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={() => {
        dragStart.current = null;
      }}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      style={{
        maxWidth: "1000px",
        display: "block",
        margin: "0 auto",
        touchAction: "none",
        cursor: "grab",
      }}
      role="img"
      aria-label="Globe"
    >
      <path d={path({ type: "Sphere" })} fill="#303030" stroke="#aaa7a3" />
      {countries.map((country) => (
        <path
          key={country.id}
          d={path(country)}
          fill="#62615f"
          stroke="#242424"
          strokeWidth={0.5}
        />
      ))}
    </svg>
  );
}
export default Globe;
