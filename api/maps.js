import { createMapFetch } from "../backend/map-snapshots.js";
import { lookupHostedSnapshot } from "../backend/hosted-snapshots.js";

export default { fetch: createMapFetch(lookupHostedSnapshot) };
