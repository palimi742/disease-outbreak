import assert from "node:assert/strict";
import process from "node:process";
import { buildSnapshots } from "../snapshots/build-snapshots.js";
import { DISEASE_CATALOG_PATH } from "../../src/lib/surveillance/diseaseCatalog.js";

const [baseUrl, mode, selection] = process.argv.slice(2);
if (!baseUrl || !["local", "hosted"].includes(mode)) {
  throw new Error("Usage: npm run verify:api -- <base-url> <local|hosted>");
}
const base = new URL(baseUrl);
if (
  !["http:", "https:"].includes(base.protocol) ||
  base.username ||
  base.password ||
  base.pathname !== "/" ||
  base.search ||
  base.hash
)
  throw new Error(
    "Use the application's root URL without credentials, paths or query parameters",
  );

const baseline = buildSnapshots();
let { files } = baseline;
if (selection === "--national-release") {
  const { readFileSync } = await import("node:fs");
  const { composeNationalRelease } =
    await import("../snapshots/build-national-release.js");
  ({ files } = composeNationalRelease(
    baseline,
    JSON.parse(
      readFileSync(
        new URL(
          "../../data/raw/national/downloads/selected-release.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  ));
} else if (selection) throw Error("Unknown API verification selection");
const mapRoute = (path) =>
  mode === "local"
    ? `/api/maps/${path}`
    : `/api/maps?path=${encodeURIComponent(path)}`;
const fetchRoute = (path) =>
  fetch(new URL(path, base), {
    signal: AbortSignal.timeout(15_000),
    redirect: "error",
  });

let verified = 0;
for (const [path, expected] of Object.entries(files)) {
  const route =
    path === DISEASE_CATALOG_PATH ? "/api/diseases" : mapRoute(path);
  const response = await fetchRoute(route);
  assert.equal(response.status, 200, `HTTP status for ${path}`);
  assert.match(
    response.headers.get("content-type") ?? "",
    /application\/json/,
    path,
  );
  // Avoid dumping potentially large source detail payloads to the terminal.
  try {
    assert.deepEqual(await response.json(), expected);
  } catch {
    throw new Error(`Published snapshot differs from the local build: ${path}`);
  }
  verified++;
}
const rejected = [
  "/api/diseases?path=other.json",
  mapRoute(DISEASE_CATALOG_PATH),
  mapRoute("unknown.json"),
];
// A baseline without Measles must reject the two paths; the release checks them for parity.
for (const path of ["measles.json", "measles-details.json"]) {
  if (!Object.hasOwn(files, path)) rejected.push(mapRoute(path));
}
for (const { resources } of files[DISEASE_CATALOG_PATH].diseases) {
  for (const collection of resources.periodCollections) {
    // Choose a syntactically valid date absent from the published index.
    const dates = new Set(
      files[collection.index].periods.map(({ periodEnd }) => periodEnd),
    );
    let year = 1900;
    while (dates.has(`${year}-01-01`)) year++;
    rejected.push(mapRoute(`${collection.mapDirectory}/${year}-01-01.json`));
    rejected.push(mapRoute(`${collection.detailDirectory}/${year}-01-01.json`));
  }
}
for (const path of rejected) {
  const response = await fetchRoute(path);
  assert.equal(response.status, 400, `Unexpectedly accessible route: ${path}`);
}
console.log(
  `Verified ${verified} ${mode} catalog/map/detail resources and ${rejected.length} rejected requests.`,
);
