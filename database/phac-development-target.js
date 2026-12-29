import { createHash } from "node:crypto";

// Pin the reviewed direct development endpoint without tracking the hostname.
const endpointDigest =
  "abf3aca07037e38084bd7a4f510746eb92828595dc3f172faad9f4ba2b44139f";

export function developmentOwnerUrl(url) {
  const direct = new URL(url);
  if (
    !["postgres:", "postgresql:"].includes(direct.protocol) ||
    createHash("sha256").update(direct.hostname).digest("hex") !==
      endpointDigest ||
    direct.username !== "neondb_owner" ||
    direct.pathname !== "/neondb" ||
    (direct.port && direct.port !== "5432") ||
    [...direct.searchParams.keys()].some(
      (key) => !["sslmode", "channel_binding"].includes(key),
    )
  )
    throw new Error(
      "Expected the reviewed direct Neon development owner connection",
    );
  direct.searchParams.set("sslmode", "verify-full");
  return direct;
}
