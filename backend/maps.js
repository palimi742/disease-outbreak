import { connect } from "../database/connect.js";

// Only enable the local read API in Vite's database mode.
export function mapApi() {
  return {
    name: "tracker-map-api",
    apply: "serve",
    configureServer(server) {
      const db = connect();
      server.httpServer?.once("close", () => db.end());
      server.middlewares.use("/api/maps", async (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        if (req.method !== "GET") {
          res.setHeader("Allow", "GET");
          res.writeHead(405).end('{"error":"GET only"}');
          return;
        }
        const path = req.url.slice(1).split("?")[0];
        try {
          const [row] =
            await db`SELECT payload::text AS body FROM map_snapshots WHERE path=${path}`;
          if (!row) res.writeHead(404).end('{"error":"Unknown snapshot"}');
          else res.end(row.body);
        } catch {
          res
            .writeHead(503)
            .end('{"error":"Check PostgreSQL and run npm run db:sync"}');
        }
      });
    },
  };
}
