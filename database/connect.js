import postgres from "postgres";
import process from "node:process";
export function connect(options = {}) {
  return postgres(
    process.env.DATABASE_URL || "postgres://127.0.0.1:5432/disease_tracker",
    { max: 3, connect_timeout: 5, onnotice: () => {}, ...options },
  );
}
