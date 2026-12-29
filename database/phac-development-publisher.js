import process from "node:process";
import postgres from "postgres";
import { developmentPublicationUrl } from "./phac-development-target.js";
import { verifyDevelopmentPublication } from "./phac-development-credentials.js";

let db;
try {
  if (process.argv.length !== 2) throw new Error("Read-only verification only");
  const url = developmentPublicationUrl(
    process.env.PHAC_DEVELOPMENT_PUBLICATION_URL,
  );
  db = postgres(url.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
    debug: false,
  });
  console.log(
    await db.begin(
      "isolation level repeatable read read only",
      verifyDevelopmentPublication,
    ),
  );
} catch (error) {
  console.error(
    "Development publication verification stopped.",
    ["login-identity", "role-audit", "reviewed-ledger"].includes(
      error?.verificationStep,
    )
      ? error.verificationStep
      : "",
    /^[A-Z0-9_]{1,32}$/.test(error?.code ?? "") ? error.code : "",
  );
  process.exitCode = 1;
} finally {
  if (db) await db.end({ timeout: 5 });
}
