import process from "node:process";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import postgres from "postgres";
import {
  developmentOwnerUrl,
  developmentIngestionUrl,
  developmentPublicationUrl,
} from "./phac-development-target.js";
import {
  auditPhacDevelopment,
  temporaryPhacPassword,
  verifyNeonDevelopmentEndpoint,
  resetPhacPassword,
  verifyDevelopmentIngestion,
  verifyDevelopmentPublication,
} from "./phac-development-credentials.js";
import { importTransaction } from "./import.js";
import { inspectDevelopmentPublication } from "./phac-development-publication.js";

const args = process.argv.slice(2);
const publication = args[0] === "--publication";
if (publication) args.shift();
// Only the two existing development-only roles can be provisioned. Keep
// independent secret files and serialize both setup operations with one lock.
const role = publication ? "phac_publication_writer" : "phac_ingestion_writer";
const credentialName = publication
  ? ".env.phac-publication-development"
  : ".env.phac-development";
const credentialVariable = publication
  ? "PHAC_DEVELOPMENT_PUBLICATION_URL"
  : "PHAC_DEVELOPMENT_INGESTION_URL";
const credentialFile = new URL("../" + credentialName, import.meta.url);
const lockFile = new URL("../.env.phac-development.lock", import.meta.url);
const auditSetup = (sql, enabled) =>
  publication
    ? auditPhacDevelopment(sql, true, enabled)
    : auditPhacDevelopment(sql, enabled, false);
const validateWriterUrl = publication
  ? developmentPublicationUrl
  : developmentIngestionUrl;
const connect = (url) =>
  postgres(url.href, {
    max: 1,
    connect_timeout: 5,
    onnotice: () => {},
    debug: false,
  });

// Neither the management CLI's password output nor exception text is logged.
function neonJson(args) {
  return JSON.parse(
    execFileSync(
      "neon",
      [...args, "--output", "json", "--no-color", "--no-analytics"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 120_000,
        maxBuffer: 1024 * 1024,
      },
    ),
  );
}

async function saveCredential(url) {
  const temporary = new URL(
    "../" + credentialName + "." + randomBytes(16).toString("hex"),
    import.meta.url,
  );
  const fd = await fs.open(temporary, "wx", 0o600);
  try {
    try {
      await fd.writeFile(credentialVariable + "=" + url.href + "\n");
      await fd.sync();
    } finally {
      await fd.close();
    }
    await fs.rename(temporary, credentialFile);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

let owner,
  writer,
  locked = false,
  stage = "target";
try {
  const direct = developmentOwnerUrl(process.env.DATABASE_URL_UNPOOLED);
  const [hostname, project, branch] = args;
  if (
    args.length !== 3 ||
    hostname !== direct.hostname ||
    !/^[a-z0-9-]+$/.test(project) ||
    !/^br-[a-z0-9-]+$/.test(branch)
  )
    throw new Error(
      "Confirm the reviewed development hostname, project and branch ID",
    );

  stage = "lock";
  await fs.mkdir(lockFile, { mode: 0o700 });
  locked = true;

  stage = "neon-branch-verification";
  verifyNeonDevelopmentEndpoint(
    neonJson([
      "api",
      "/projects/" + project + "/branches/" + branch + "/endpoints",
    ]),
    branch,
    hostname,
  );

  stage = "disabled-role-initialization";
  owner = connect(direct);
  await importTransaction(owner, undefined, async (sql) => {
    await auditSetup(sql, false);
    const [row] =
      await sql`SELECT (SELECT count(*)::int FROM jsonb_object_keys(raw_files)) AS files
      FROM phac_ingestion_dev.accepted_releases WHERE id=baseline_digest`;
    if (row?.files !== 4) throw new Error("Backfill required");
    if (publication) await inspectDevelopmentPublication(sql);
    const temporary = temporaryPhacPassword();
    if (!/^[a-f0-9]{64}Aa9!$/.test(temporary))
      throw new Error("Invalid temporary password");
    // Neon rejects pre-hashed SCRAM verifiers. Only a disposable value for
    // a disabled login enters SQL; the final provider-generated secret does not.
    await sql.unsafe(
      "ALTER ROLE " + role + " NOLOGIN PASSWORD '" + temporary + "'",
    );
    await auditSetup(sql, false);
  });

  stage = "neon-password-reset";
  const password = resetPhacPassword(
    neonJson([
      "roles",
      "reset-password",
      role,
      "--project-id",
      project,
      "--branch",
      branch,
      "--wait",
    ]),
    role,
  );
  const writerUrl = new URL(direct.href);
  writerUrl.username = role;
  writerUrl.password = encodeURIComponent(password);
  validateWriterUrl(writerUrl.href);

  stage = "save-and-enable";
  await importTransaction(owner, undefined, async (sql) => {
    // Do not replace an existing active login's credentials on retry.
    await auditSetup(sql, false);
    await saveCredential(writerUrl);
    await sql`ALTER ROLE ${sql(role)} LOGIN`;
    await auditSetup(sql, true);
  });

  stage = "restricted-login-verification";
  writer = connect(writerUrl);
  const result = await writer.begin(
    "isolation level repeatable read read only",
    publication ? verifyDevelopmentPublication : verifyDevelopmentIngestion,
  );
  console.log({
    ...result,
    credentialFile: credentialName,
    publicationWriter: publication ? "verified_login" : "no_login",
  });
} catch (error) {
  console.error(
    "Development writer login setup stopped at",
    stage,
    error.code && /^[A-Z0-9_]{1,32}$/.test(error.code) ? error.code : "",
  );
  console.error(
    "Keep credential files private. If setup reached save-and-enable or later, run the verification command before retrying. Do not reset an enabled role.",
  );
  process.exitCode = 1;
} finally {
  if (writer) await writer.end({ timeout: 5 });
  if (owner) await owner.end({ timeout: 5 });
  if (locked) await fs.rmdir(lockFile);
}
