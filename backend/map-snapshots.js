import {
  DISEASE_CATALOG_PATH,
  isSnapshotPath,
  validateDiseaseCatalog,
} from "../src/lib/surveillance/diseaseCatalog.js";
import {
  findPublishedResource,
  validatePeriodIndex,
} from "../src/lib/surveillance/publishedResources.js";

export async function readSnapshot(db, path) {
  const [row] = await db`
    SELECT payload::text AS body
    FROM map_snapshots
    WHERE path = ${path}
  `;
  return row?.body;
}

export function jsonResponse(status, body, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export async function serveSnapshot(method, path, lookup) {
  if (method !== "GET") {
    return jsonResponse(405, '{"error":"GET only"}', { Allow: "GET" });
  }
  if (!isSnapshotPath(path) || path === DISEASE_CATALOG_PATH) {
    return jsonResponse(400, '{"error":"Invalid snapshot path"}');
  }
  try {
    // Authorize against the actual published catalog for this database, never
    // against client input, a filename pattern alone or an arbitrary table row.
    const catalogBody = await lookup(DISEASE_CATALOG_PATH);
    if (catalogBody === undefined) throw new Error("Catalog not published");
    const catalog = validateDiseaseCatalog(JSON.parse(catalogBody));
    const resource = findPublishedResource(catalog, path);
    if (!resource)
      return jsonResponse(400, '{"error":"Invalid snapshot path"}');
    if (resource.index) {
      const indexBody = await lookup(resource.index);
      if (indexBody === undefined)
        throw new Error("Period index not published");
      const index = validatePeriodIndex(JSON.parse(indexBody));
      if (
        !index.periods.some(({ periodEnd }) => periodEnd === resource.periodEnd)
      )
        return jsonResponse(400, '{"error":"Invalid snapshot path"}');
    }
    const body = await lookup(path);
    return body === undefined
      ? jsonResponse(404, '{"error":"Unknown snapshot"}')
      : jsonResponse(200, body);
  } catch {
    // Do not disclose database errors or infrastructure details to browsers.
    return jsonResponse(
      503,
      '{"error":"Surveillance data temporarily unavailable"}',
    );
  }
}

export function createMapFetch(lookup) {
  return (request) => {
    const paths = new URL(request.url).searchParams.getAll("path");
    return serveSnapshot(
      request.method,
      paths.length === 1 ? paths[0] : null,
      lookup,
    );
  };
}
