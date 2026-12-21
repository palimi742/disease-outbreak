import { jsonResponse } from "./map-snapshots.js";
import {
  DISEASE_CATALOG_PATH,
  validateDiseaseCatalog,
} from "../src/lib/surveillance/diseaseCatalog.js";

export async function serveDiseaseCatalog(method, url, lookup) {
  if (method !== "GET") {
    return jsonResponse(405, '{"error":"GET only"}', { Allow: "GET" });
  }
  if (url.pathname !== "/api/diseases" || url.search) {
    return jsonResponse(400, '{"error":"Invalid catalog request"}');
  }
  try {
    const body = await lookup(DISEASE_CATALOG_PATH);
    if (body === undefined) {
      return jsonResponse(404, '{"error":"Disease catalog not published"}');
    }
    const catalog = validateDiseaseCatalog(JSON.parse(body));
    return jsonResponse(200, JSON.stringify(catalog));
  } catch {
    return jsonResponse(
      503,
      '{"error":"Disease catalog temporarily unavailable"}',
    );
  }
}

export function createDiseaseCatalogFetch(lookup) {
  return (request) =>
    serveDiseaseCatalog(request.method, new URL(request.url), lookup);
}
