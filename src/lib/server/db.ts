import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";
import { requireEnv } from "./env";

// The HTTP driver: every query is one round trip and nothing holds a connection open, so Neon
// can sleep between the few calls a day this app makes. `db.batch` gives atomic multi-statement writes.
type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { amadoraDb?: DB };

/** Lazily built so a missing DATABASE_URL fails the request that needs it, not the build. */
export function db(): DB {
  globalForDb.amadoraDb ??= drizzle({ client: neon(requireEnv("DATABASE_URL")), schema });
  return globalForDb.amadoraDb;
}

export { schema };
