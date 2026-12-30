import { addWorldReports } from "../scripts/prepare/world-reports.js";
import { addRegionalPreview } from "../scripts/prepare/regional-preview.js";
import { readFileSync } from "node:fs";
import { prepareNational } from "../scripts/prepare/prepare-who-national.js";
import { buildNationalCandidate } from "../scripts/snapshots/build-national-candidate.js";
export function privateNationalPreview() {
  return {
    name: "private-national",
    apply: "serve",
    configureServer(server) {
      if (
        server.config.server.host !== "127.0.0.1" ||
        server.config.server.cors !== false
      )
        throw new Error("National preview requires loopback and disabled CORS");
      const baseline = JSON.parse(
        readFileSync("src/data/maps/disease-catalog.json", "utf8"),
      );
      const ukReports = [];
      const files = buildNationalCandidate(
        baseline,
        prepareNational(ukReports),
      );
      addRegionalPreview(files);
      addWorldReports(files, ukReports);
      server.middlewares.use("/_local-national", (req, res) => {
        const path = req.url.slice(1);
        if (
          !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? "") ||
          !Object.hasOwn(files, path) ||
          req.method !== "GET"
        ) {
          res.writeHead(404).end();
          return;
        }
        res
          .writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          })
          .end(JSON.stringify(files[path]));
      });
    },
  };
}
