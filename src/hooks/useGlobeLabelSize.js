import { useEffect, useState } from "react";

// Keep text readable in CSS pixels despite the SVG's 850-unit viewBox.
export default function useGlobeLabelSize(svgRef, viewSize) {
  const [fontSize, setFontSize] = useState(18);
  useEffect(() => {
    const svg = svgRef.current;
    const observer = new ResizeObserver(() => {
      const { width, height } = svg.getBoundingClientRect();
      if (width && height)
        setFontSize((16 * viewSize) / Math.min(width, height));
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [svgRef, viewSize]);
  return fontSize;
}
