import { spawnSync } from "node:child_process";
import process from "node:process";
import { developmentOwnerUrl } from "./phac-development-target.js";

// Keep cloud operations explicit; the ordinary local scripts remain unchanged.
const commands = {
  sync: ["database/sync.js"],
  test: ["--test", "database/import.test.js"],
  "test-ingestion": ["--test", "database/phac-ingestion.test.js"],
  "test-publication": [
    "--test",
    "database/phac-development-publication.test.js",
  ],
  "test-national-release": ["--test", "database/national-release.test.js"],
  dev: ["node_modules/vite/bin/vite.js", "--mode", "database"],
};
const task = process.argv[2];
if (!Object.hasOwn(commands, task))
  throw new Error(`Expected one of: ${Object.keys(commands).join(", ")}`);

// Migrations and tests need a direct connection; API reads use the pooled URL.
const variable = task === "dev" ? "DATABASE_URL" : "DATABASE_URL_UNPOOLED";
const url = process.env[variable];
if (!url)
  throw new Error(`Missing ${variable}; pull Neon Postgres variables first`);
const parsed = new URL(url);
if (
  !["postgres:", "postgresql:"].includes(parsed.protocol) ||
  !parsed.hostname.endsWith(".neon.tech") ||
  (task !== "dev" && parsed.hostname.includes("-pooler."))
) {
  throw new Error(
    `Expected a ${task === "dev" ? "Neon" : "direct Neon"} connection`,
  );
}

const env = {
  ...process.env,
  DATABASE_URL: [
    "test-ingestion",
    "test-publication",
    "test-national-release",
  ].includes(task)
    ? developmentOwnerUrl(url).href
    : url,
};
if (task === "dev") {
  // The local API only needs the pooled reader connection.
  delete env.DATABASE_URL_UNPOOLED;
}

const result = spawnSync(process.execPath, commands[task], {
  env,
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
