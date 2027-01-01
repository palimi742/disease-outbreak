import { scaleLinear } from "d3";
export function mapColor(ticks, palette) {
  const fraction = scaleLinear()
    .domain(ticks)
    .range(ticks.map((_, i) => i / (ticks.length - 1)))
    .clamp(true);
  // Reserve the lightest swatch for a reported zero.
  return (value) => palette(value === 0 ? 0 : 0.13 + 0.87 * fraction(value));
}
