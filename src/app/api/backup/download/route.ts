import { and, eq } from "drizzle-orm";
import { currentUserId } from "@/auth";
import { db, schema } from "@/lib/server/db";
import { open } from "@/lib/server/crypto";

/** The latest backup, unsealed, as the gzipped snapshot the phone uploaded. `?slot=1` for the one before. */
export async function GET(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  const slot = new URL(req.url).searchParams.get("slot") === "1" ? 1 : 0;
  const [row] = await db()
    .select({ data: schema.backups.data })
    .from(schema.backups)
    .where(and(eq(schema.backups.userId, userId), eq(schema.backups.slot, slot)));
  if (!row) return Response.json({ error: "No backup yet." }, { status: 404 });
  return new Response(new Uint8Array(open(row.data)), { headers: { "Content-Type": "application/gzip", "Cache-Control": "no-store" } });
}
