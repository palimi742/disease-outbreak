import process from "node:process";
import { connect } from "./connect.js";
import { sync } from "./import.js";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
const db = connect();
try {
  console.log(
    await sync(db, buildSnapshots(), {
      schema: "public",
      guardBaseline: true,
      expectedBaseline: process.env.EXPECTED_BASELINE_DIGEST,
    }),
  );
} finally {
  await db.end();
}
