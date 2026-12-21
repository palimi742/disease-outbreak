import { connect } from "../database/connect.js";
import { readSnapshot, serveSnapshot } from "./map-snapshots.js";
import { serveDiseaseCatalog } from "./disease-catalog.js";

// Only enable the local read API in Vite's database mode.
export function mapApi(connectDb = connect) {
  return {
    name: "tracker-map-api",
    apply: "serve",
    configureServer(server) {
      const db = connectDb();
      server.httpServer?.once("close", () => db.end());
      server.middlewares.use("/api/diseases", async (req, res) => {
        const response = await serveDiseaseCatalog(
          req.method,
          new URL(
            req.originalUrl ?? `/api/diseases${req.url === "/" ? "" : req.url}`,
            "http://localhost",
          ),
          (path) => readSnapshot(db, path),
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      });
      server.middlewares.use("/api/maps", async (req, res) => {
        const path = req.url.slice(1).split("?")[0];
        const response = await serveSnapshot(req.method, path, (path) =>
          readSnapshot(db, path),
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      });
    },
  };
}
