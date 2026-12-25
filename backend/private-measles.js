import fs from "node:fs";
import { validateDiseaseCatalog } from "../src/lib/surveillance/diseaseCatalog.js";
import { canonical } from "../src/lib/surveillance/contracts.js";
import {
  PRIVATE_MEASLES_PREFIX,
  privateMeaslesPaths,
} from "../src/lib/privateMeaslesSource.js";

// The explicit run ID selects one successfully staged candidate; never search
// for arbitrary files, follow a URL-supplied path or expose the raw directory.
export function privateMeaslesPreview(runId, source = "who") {
  if (!["who", "cdc"].includes(source))
    throw new Error("Invalid private Measles candidate source");
  if (
    typeof runId !== "string" ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(runId)
  ) {
    throw new Error(
      "Set MEASLES_CANDIDATE_ID to a prepared candidate run ID. Run the appropriate prepare:measles-maps or prepare:cdc-measles-maps command first.",
    );
  }
  const directory = new URL(
    `../data/raw/${source}/measles/downloads/candidates/${runId}/`,
    import.meta.url,
  );
  const read = (path) =>
    JSON.parse(fs.readFileSync(new URL(path, directory), "utf8"));
  const manifest = read("LOCAL-ONLY.json");
  const payloads = new Map(
    privateMeaslesPaths.map((path) => [path, read(path)]),
  );
  const catalog = validateDiseaseCatalog(payloads.get("disease-catalog.json"));
  const baseline = JSON.parse(
    fs.readFileSync(
      new URL("../src/data/maps/disease-catalog.json", import.meta.url),
      "utf8",
    ),
  );
  const measles = catalog.diseases.find(({ id }) => id === "measles");
  if (
    manifest.localOnly !== true ||
    manifest.publicRedistributionCleared !== false ||
    !privateMeaslesPaths.every((path) => manifest.resources.includes(path)) ||
    payloads.get("measles.json").localOnly !== true ||
    payloads.get("measles-details.json").localOnly !== true ||
    measles?.resources.map !== "measles.json" ||
    measles.resources.details !== "measles-details.json" ||
    measles.resources.periodCollections.length !== 0 ||
    canonical(catalog.diseases.filter(({ id }) => id !== "measles")) !==
      canonical(baseline.diseases.filter(({ id }) => id !== "measles"))
  )
    throw new Error(
      "Invalid or incompatible local Measles candidate. Regenerate it.",
    );

  if (source === "cdc") {
    const map = payloads.get("measles.json");
    const details = payloads.get("measles-details.json");
    const normalMap = JSON.parse(
      fs.readFileSync(
        new URL("../src/data/maps/measles.json", import.meta.url),
        "utf8",
      ),
    );
    const normalDetails = JSON.parse(
      fs.readFileSync(
        new URL("../src/data/maps/measles-details.json", import.meta.url),
        "utf8",
      ),
    );
    if (
      map.regionalCoverage?.USA?.metricId !==
        "measles_cdc_confirmed_resident_cases" ||
      map.regionalObservations?.length !== 52 ||
      canonical(map.observations) !== canonical(normalMap.observations) ||
      canonical(map.period) !== canonical(normalMap.period) ||
      Object.entries(normalDetails.observations).some(
        ([id, row]) => canonical(details.observations?.[id]) !== canonical(row),
      ) ||
      !measles.metrics.some(
        ({ id }) => id === "measles_cdc_confirmed_resident_cases",
      ) ||
      details.sourceProfiles?.["cdc-resident-measles"]?.reuseReview
        ?.publicRedistributionCleared !== false
    )
      throw new Error(
        "Invalid or incompatible CDC regional candidate. Regenerate it.",
      );
  }

  return {
    name: "private-measles-preview",
    apply: "serve",
    configureServer(server) {
      if (
        server.config.server.host !== "127.0.0.1" ||
        server.config.server.cors !== false
      ) {
        throw new Error(
          "Private Measles preview must remain loopback-only with CORS disabled.",
        );
      }
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith(PRIVATE_MEASLES_PREFIX)) return next();
        const path = req.url.slice(PRIVATE_MEASLES_PREFIX.length);
        if (
          req.method !== "GET" ||
          !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? "") ||
          !payloads.has(path)
        ) {
          res.statusCode = 404;
          return res.end();
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify(payloads.get(path)));
      });
    },
  };
}
