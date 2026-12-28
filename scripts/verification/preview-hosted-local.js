import process from "node:process";
import { preview } from "vite";
import { connect } from "../../database/connect.js";
import mapApi from "../../api/maps.js";
import catalogApi from "../../api/diseases.js";

// Exercise the actual hosted handlers using the local development database.
// Never inherit a Neon/production URL. PostgreSQL sessions default to read-only.
// This tests hosted routing, not the cloud deployment or production role.
process.env.DATABASE_URL =
  "postgres://127.0.0.1:5432/disease_tracker?default_transaction_read_only=on";

const probe = connect({ max: 1 });
try {
  const [row] = await probe`SHOW transaction_read_only`;
  if (row.transaction_read_only !== "on") {
    throw new Error(
      "Hosted local preview requires read-only database sessions.",
    );
  }
} finally {
  await probe.end();
}

const server = await preview({
  preview: { host: "127.0.0.1", port: 4173, cors: false },
  plugins: [
    {
      name: "hosted-local-verification",
      configurePreviewServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url, "http://127.0.0.1");
          const handler =
            url.pathname === "/api/maps"
              ? mapApi
              : url.pathname === "/api/diseases"
                ? catalogApi
                : null;
          if (!handler) return next();
          try {
            const response = await handler.fetch(
              new Request(url, { method: req.method }),
            );
            res.writeHead(
              response.status,
              Object.fromEntries(response.headers),
            );
            res.end(await response.text());
          } catch {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end('{"error":"Local hosted preview failed"}');
          }
        });
      },
    },
  ],
});
console.log("Local hosted API preview: read-only local PostgreSQL sessions.");
server.printUrls();
