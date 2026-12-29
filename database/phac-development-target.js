import { createHash } from "node:crypto";

// Pin the reviewed direct development endpoint without tracking the hostname.
const endpointDigest =
  "abf3aca07037e38084bd7a4f510746eb92828595dc3f172faad9f4ba2b44139f";

export function validateDirectDevelopmentUrl(url, role, expectedHostDigest) {
  const direct = new URL(url);
  if (
    !["postgres:", "postgresql:"].includes(direct.protocol) ||
    createHash("sha256").update(direct.hostname).digest("hex") !==
      expectedHostDigest ||
    direct.username !== role ||
    !direct.password ||
    direct.hash ||
    direct.pathname !== "/neondb" ||
    (direct.port && direct.port !== "5432") ||
    [...direct.searchParams.keys()].some(
      (key) => !["sslmode", "channel_binding"].includes(key),
    )
  )
    throw new Error(
      "Expected the reviewed direct Neon development connection and role",
    );
  direct.searchParams.set("sslmode", "verify-full");
  return direct;
}

export function developmentOwnerUrl(url) {
  return validateDirectDevelopmentUrl(url, "neondb_owner", endpointDigest);
}

export function developmentIngestionUrl(url) {
  return validateDirectDevelopmentUrl(
    url,
    "phac_ingestion_writer",
    endpointDigest,
  );
}

export function developmentPublicationUrl(url) {
  return validateDirectDevelopmentUrl(
    url,
    "phac_publication_writer",
    endpointDigest,
  );
}
