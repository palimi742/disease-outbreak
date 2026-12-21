const publicSnapshots = new Set([
  "influenza.json",
  "influenza-details.json",
  "dengue.json",
  "dengue-details.json",
  "mexico-catalog.json",
]);
const weeklySnapshot = /^mexico(?:-details)?\/\d{4}-\d{2}-\d{2}\.json$/;

function isPublicSnapshot(path) {
  return (
    typeof path === "string" &&
    (publicSnapshots.has(path) ||
      (path.endsWith(".json") && weeklySnapshot.test(path)))
  );
}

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
  if (!isPublicSnapshot(path)) {
    return jsonResponse(400, '{"error":"Invalid snapshot path"}');
  }
  try {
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
