import { loadPrivateMeasles } from "./privateMeaslesSource.js";
import { validateDiseaseCatalog } from "./surveillance/diseaseCatalog.js";

export async function loadDiseaseCatalog(source, fetcher = fetch, loadStatic) {
  if (source === "private-measles")
    return validateDiseaseCatalog(
      await loadPrivateMeasles("disease-catalog.json", fetcher),
    );
  if (source === "static") return validateDiseaseCatalog(await loadStatic());
  if (source !== "local-api" && source !== "hosted-api") {
    throw new Error(`Unknown catalog source: ${source}`);
  }
  const response = await fetcher("/api/diseases");
  if (!response.ok) {
    throw new Error(`Unable to load disease catalog (HTTP ${response.status})`);
  }
  return validateDiseaseCatalog(await response.json());
}

const normalize = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export function searchDiseases(diseases, query) {
  const term = normalize(query);
  return diseases.filter((disease) =>
    [disease.name, ...disease.aliases].some((name) =>
      normalize(name).includes(term),
    ),
  );
}
