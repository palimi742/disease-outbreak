const snapshotPaths = {
  influenza: "influenza.json",
  influenzaDetails: "influenza-details.json",
  dengue: "dengue.json",
  dengueDetails: "dengue-details.json",
  mexicoCatalog: "mexico-catalog.json",
};

export function mapDataSource({ mode, production, hosted }) {
  if (mode === "database") return "local-api";
  if (production && hosted?.trim().toLowerCase() === "true") {
    return "hosted-api";
  }
  return "static";
}

export function snapshotPath(key) {
  if (Object.hasOwn(snapshotPaths, key)) return snapshotPaths[key];
  const match = /^(mexico|mexicoDetails):(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (!match || match[0] !== key) throw new Error(`Unknown dataset: ${key}`);
  const [, dataset, week] = match;
  const folder = dataset === "mexicoDetails" ? "mexico-details" : "mexico";
  return `${folder}/${week}.json`;
}

export async function loadMapDataset(key, source, fetcher = fetch) {
  const path = snapshotPath(key);
  let url;
  if (source === "local-api") {
    url = `/api/maps/${path}`;
  } else if (source === "hosted-api") {
    url = `/api/maps?path=${encodeURIComponent(path)}`;
  } else {
    throw new Error(`Unknown map API source: ${source}`);
  }
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`Unable to load ${key} (HTTP ${response.status})`);
  }
  return response.json();
}
