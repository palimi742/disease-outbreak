import { connect } from "./connect.js";
import { sync } from "./import.js";
import { buildSnapshots } from "../scripts/snapshots/build-snapshots.js";
const db = connect();
try {
  console.log(await sync(db, buildSnapshots()));
} finally {
  await db.end();
}
