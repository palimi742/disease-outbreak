import { geoOrthographic, geoPath, pointer } from "d3";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { focusForArea } from "../lib/globeFocus";
import useGlobeLabelSize from "../hooks/useGlobeLabelSize";
import GlobeLabels from "./GlobeLabels";
import { areaColor, areaDescription } from "../lib/influenza";

import { allCountries, countries, regions } from "../lib/globeAreas";

const selectableAreas = [...countries, ...regions];

const MIN_SCALE = 200;
const MAX_SCALE = 5000;

function Globe({
  ref,
  selectedRegion,
  onRegionSelect,
  observations,
  influenzaEnabled,
  regionalObservations,
  regionalEnabled,
  getAreaColor,
  getAreaDescription,
}) {
  const width = 850;
  const height = 850;
  const svgRef = useRef(null);
  const labelFontSize = useGlobeLabelSize(svgRef, width);

  const [rotation, setRotation] = useState([100, -25, 0]);
  const zoomAnimation = useRef(null);
  const selectionTimer = useRef(null);

  // Remembers the starting position of a drag without triggering a render.
  const dragStart = useRef(null);
  const [scale, setScale] = useState(390);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(zoomAnimation.current);
      clearTimeout(selectionTimer.current);
    };
  }, []);

  function stopZoomAnimation() {
    cancelAnimationFrame(zoomAnimation.current);
    zoomAnimation.current = null;
  }

  function cancelPendingSelection() {
    clearTimeout(selectionTimer.current);
    selectionTimer.current = null;
  }

  const projection = geoOrthographic()
    .translate([width / 2, height / 2])
    .scale(scale)
    .rotate(rotation);

  const path = geoPath(projection);
  // Converts geographic data into SVG drawing instructions using our projection.

  function handleWheel(event) {
    stopZoomAnimation();
    // Wheel events can report pixels, lines, or pages. Normalize before zooming.
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    const delta = Math.max(-100, Math.min(100, event.deltaY * unit));
    setScale((currentScale) => {
      // Proportional zoom stays responsive even when viewing a single region.
      const nextScale = currentScale * Math.exp(-delta * 0.0015);
      return Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
    });
  }

  function handlePointerDown(event) {
    //Only begin to drag with the primary pointer and left mouse button.
    if (!event.isPrimary || event.button !== 0) return;
    stopZoomAnimation();
    cancelPendingSelection();
    const regionElement = event.target.closest("[data-region-id]");
    const regionId = regionElement?.getAttribute("data-region-id");

    dragStart.current = {
      pointerId: event.pointerId,
      regionId,
      x: event.clientX,
      y: event.clientY,
      rotation: [...rotation],
      moved: false,
    };

    // Continue receiving movement even if the pointer leaves the SVG.
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;

    const distanceX = event.clientX - start.x;
    const distanceY = event.clientY - start.y;

    if (Math.hypot(distanceX, distanceY) > 5) {
      start.moved = true;
    }

    // Convert movement in screen pixels into rotation in degrees.
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const screenScale = Math.hypot(matrix.a, matrix.b);
    if (!screenScale) return;
    // Smaller angular steps at close zoom keep dragging controllable.
    const sensitivity = (0.3 * 390) / (scale * screenScale);
    setRotation([
      start.rotation[0] + distanceX * sensitivity,
      Math.max(-90, Math.min(90, start.rotation[1] - distanceY * sensitivity)),
      0,
    ]);
  }

  function handlePointerUp(event) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;

    dragStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (
      event.type !== "pointerup" ||
      start.moved ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5 ||
      start.regionId === undefined
    ) {
      return;
    }

    const region = selectableAreas.find(
      (candidate) => String(candidate.id) === start.regionId,
    );
    if (!region) return;

    selectionTimer.current = setTimeout(() => {
      selectionTimer.current = null;
      onRegionSelect(region);
      const focus = focusForArea(region, width, height);
      if (focus) animateTo(focus.rotation, focus.scale);
    }, 300);
  }

  function handleDoubleClick(event) {
    event.preventDefault();
    cancelPendingSelection();
    // D3 pointer converts browser coordinates into the SVG's viewBox units.
    const [x, y] = pointer(event.nativeEvent, event.currentTarget);
    const [centerX, centerY] = projection.translate();
    if (Math.hypot(x - centerX, y - centerY) > projection.scale()) return;

    // Invert maps the clicked drawing position back to longitude/latitude.
    const location = projection.invert([x, y]);
    if (!location || !location.every(Number.isFinite)) return;

    const [longitude, latitude] = location;
    animateTo([-longitude, -latitude, 0], Math.min(MAX_SCALE, scale * 1.8));
  }

  function animateTo(targetRotation, targetScale) {
    stopZoomAnimation();
    const startRotation = [...rotation];
    const startScale = scale;
    const targetLatitudeRotation = targetRotation[1];
    // Wrap the longitude difference so the globe takes the shorter turn.
    const longitudeChange =
      ((((targetRotation[0] - startRotation[0]) % 360) + 540) % 360) - 180;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRotation([
        startRotation[0] + longitudeChange,
        targetLatitudeRotation,
        0,
      ]);
      setScale(targetScale);
      return;
    }

    const duration = 600;
    let startTime;
    function animate(time) {
      if (startTime === undefined) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      setRotation([
        startRotation[0] + longitudeChange * eased,
        startRotation[1] + (targetLatitudeRotation - startRotation[1]) * eased,
        0,
      ]);
      setScale(startScale * Math.pow(targetScale / startScale, eased));

      if (progress < 1) {
        zoomAnimation.current = requestAnimationFrame(animate);
      } else {
        zoomAnimation.current = null;
      }
    }
    zoomAnimation.current = requestAnimationFrame(animate);
  }
  useImperativeHandle(ref, () => ({
    focusArea(area) {
      cancelPendingSelection();
      const focus = focusForArea(area, width, height);
      if (focus) animateTo(focus.rotation, focus.scale);
    },
  }));

  return (
    <svg
      ref={svgRef}
      className="globe-canvas"
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={() => {
        dragStart.current = null;
      }}
      viewBox={`0 0 ${width} ${height}`}
      style={{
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
          data-region-id={country.id}
          d={path(country)}
          fill={
            getAreaColor
              ? getAreaColor(country)
              : areaColor(
                  country,
                  observations,
                  regionalObservations,
                  regionalEnabled,
                )
          }
          stroke={selectedRegion?.id === country.id ? "#f5b942" : "#242424"}
          strokeWidth={selectedRegion?.id === country.id ? 2 : 0.5}
        >
          <title>
            {getAreaDescription
              ? getAreaDescription(country)
              : areaDescription(
                  country,
                  observations,
                  influenzaEnabled,
                  regionalObservations,
                  regionalEnabled,
                )}
          </title>
        </path>
      ))}
      {regions.map((region) => (
        <path
          key={region.id}
          data-region-id={region.id}
          d={path(region)}
          fill={
            getAreaColor
              ? getAreaColor(region)
              : areaColor(
                  region,
                  observations,
                  regionalObservations,
                  regionalEnabled,
                )
          }
          stroke={selectedRegion?.id === region.id ? "#f5b942" : "#242424"}
          strokeWidth={selectedRegion?.id === region.id ? 2 : 0.5}
        >
          <title>
            {getAreaDescription
              ? getAreaDescription(region)
              : areaDescription(
                  region,
                  observations,
                  influenzaEnabled,
                  regionalObservations,
                  regionalEnabled,
                )}
          </title>
        </path>
      ))}
      <GlobeLabels
        fontSize={labelFontSize}
        countries={allCountries}
        regions={regions}
        projection={projection}
        scale={scale}
        width={width}
        height={height}
      />
    </svg>
  );
}
export default Globe;
