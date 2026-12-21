import { createDiseaseCatalogFetch } from "../backend/disease-catalog.js";
import { lookupHostedSnapshot } from "../backend/hosted-snapshots.js";

export default { fetch: createDiseaseCatalogFetch(lookupHostedSnapshot) };
