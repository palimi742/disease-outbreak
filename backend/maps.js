import { connect } from "../database/connect.js";
import { readSnapshot, serveSnapshot } from "./map-snapshots.js";

// Only enable the local read API in Vite's database mode.
export function mapApi() {
  return {
    name: "tracker-map-api",
    apply: "serve",
    configureServer(server) {
      const db = connect();
      server.httpServer?.once("close", () => db.end());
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
