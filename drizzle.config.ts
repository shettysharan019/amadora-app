import { config } from "dotenv";
import type { Config } from "drizzle-kit";

config({ path: ".env.local" });

export default {
  schema: "./src/lib/server/schema.ts",
  out: "./src/lib/server/migrations",
  dialect: "postgresql",
  // health.* and mcp_auth.* live in the same database but belong to ../health-pipeline's own migrator.
  schemaFilter: ["public"],
  dbCredentials: { url: process.env.DATABASE_URL! },
} satisfies Config;
