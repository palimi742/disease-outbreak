// Only these three candidate resources can override the ordinary static loader.
// No private source workbook, archive, manifest or historical resource is served.
export const PRIVATE_MEASLES_MODE = "measles-local";
export const PRIVATE_MEASLES_PREFIX = "/_local-measles/";
export const privateMeaslesPaths = Object.freeze([
  "disease-catalog.json",
  "measles.json",
  "measles-details.json",
]);

export async function loadPrivateMeasles(path, fetcher = fetch) {
  if (!privateMeaslesPaths.includes(path))
    throw new Error("Invalid private candidate path");
  const response = await fetcher(PRIVATE_MEASLES_PREFIX + path, {
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(`Unable to load ${path} (HTTP ${response.status})`);
  return response.json();
}
