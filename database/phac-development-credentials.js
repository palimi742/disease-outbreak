import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import { inspectDevelopmentPublication } from "./phac-development-publication.js";

// Neon requires a plaintext password for initial SQL provisioning. This
// disposable password is assigned only to a NOLOGIN role and rotated through
// the Neon API before the role can authenticate.
export function temporaryPhacPassword() {
  return randomBytes(32).toString("hex") + "Aa9!";
}

export function verifyNeonDevelopmentEndpoint(response, branch, hostname) {
  if (
    !Array.isArray(response?.endpoints) ||
    !response.endpoints.some(
      (endpoint) =>
        endpoint.branch_id === branch &&
        endpoint.host === hostname &&
        endpoint.type === "read_write",
    )
  )
    throw new Error(
      "Neon branch does not match the pinned development endpoint",
    );
}

export function resetPhacPassword(response, role = "phac_ingestion_writer") {
  if (
    !["phac_ingestion_writer", "phac_publication_writer"].includes(role) ||
    response?.name !== role ||
    typeof response.password !== "string" ||
    response.password.length < 16 ||
    /\s/.test(response.password)
  )
    throw new Error("Invalid Neon role reset response");
  return response.password;
}

export async function auditPhacDevelopment(
  sql,
  ingestionLogin,
  publicationLogin = false,
) {
  // Ingestion can operate both before and after the separate publisher login
  // is enabled. Only the login flag is read from the catalog; privileges and
  // all other role attributes are checked against the fixed contract.
  if (publicationLogin === "current") {
    const [role] =
      await sql`SELECT rolcanlogin FROM pg_catalog.pg_roles WHERE rolname='phac_publication_writer'`;
    if (typeof role?.rolcanlogin !== "boolean")
      throw new Error("Missing development publication role");
    publicationLogin = role.rolcanlogin;
  }
  if (
    typeof ingestionLogin !== "boolean" ||
    typeof publicationLogin !== "boolean"
  )
    throw new Error("Invalid expected development login state");
  const query = await fs.readFile(
    new URL("./verify-phac-development.sql", import.meta.url),
    "utf8",
  );
  await sql`SELECT set_config('phac.audit_ingestion_login', ${ingestionLogin ? "on" : "off"}, true)`;
  await sql`SELECT set_config('phac.audit_publication_login', ${publicationLogin ? "on" : "off"}, true)`;
  const roles = await sql.unsafe(query);
  const checks = [
    "role_ok",
    "public_ok",
    "archive_ok",
    "ledger_ok",
    "isolation_ok",
  ];
  if (
    roles.length !== 3 ||
    roles.some((row) => checks.some((key) => row[key] !== true))
  ) {
    throw new Error("Development role verification failed");
  }
  return 15;
}

export async function verifyDevelopmentIngestion(sql) {
  let step = "login-identity";
  try {
    const [identity] =
      await sql`SELECT current_user AS role, session_user AS login`;
    if (
      identity.role !== "phac_ingestion_writer" ||
      identity.login !== identity.role
    )
      throw new Error("Unexpected development ingestion login");
    step = "role-audit";
    const checks = await auditPhacDevelopment(sql, true, "current");
    step = "public-baseline";
    const [baseline] =
      await sql`SELECT count(*)::int AS count FROM public.map_snapshots`;
    step = "private-archive";
    const [archive] = await sql`SELECT
      (SELECT count(*)::int FROM jsonb_object_keys(raw_files)) AS files
      FROM phac_ingestion_dev.accepted_releases WHERE id=baseline_digest`;
    if (baseline.count !== 110 || archive?.files !== 4)
      throw new Error(
        "Development archive baseline or original file retention differs",
      );
    return {
      status: "verified",
      role: identity.role,
      checks,
      snapshots: baseline.count,
      archivedFiles: archive.files,
      publicPublicationPerformed: false,
    };
  } catch (error) {
    // Preserve the database error for classification without printing its text.
    throw Object.assign(error, { verificationStep: step });
  }
}

export async function verifyDevelopmentPublication(sql) {
  let step = "login-identity";
  try {
    const [identity] =
      await sql`SELECT current_user AS role, session_user AS login`;
    if (
      identity.role !== "phac_publication_writer" ||
      identity.login !== identity.role
    )
      throw new Error("Unexpected development publication login");
    step = "role-audit";
    const checks = await auditPhacDevelopment(sql, true, true);
    step = "reviewed-ledger";
    return {
      role: identity.role,
      checks,
      ...(await inspectDevelopmentPublication(sql)),
    };
  } catch (error) {
    throw Object.assign(error, { verificationStep: step });
  }
}
