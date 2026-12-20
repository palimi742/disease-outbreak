import process from "node:process";
import { connect } from "../database/connect.js";
import { createMapFetch, readSnapshot } from "../backend/map-snapshots.js";

let db;

async function lookup(path) {
  // A hosted API must never fall back to the local database.
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }
  db ??= connect({
    max: 3,
    connect_timeout: 10,
    idle_timeout: 20,
    max_lifetime: 300,
    prepare: false,
  });
  return readSnapshot(db, path);
}

export default { fetch: createMapFetch(lookup) };
