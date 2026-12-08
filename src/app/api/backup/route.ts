import { and, eq } from "drizzle-orm";
import { auth, currentUserId } from "@/auth";
import { db, schema } from "@/lib/server/db";
import { seal } from "@/lib/server/crypto";
import { isHealthOwner, mirrorStatements, sessionRows, unpackSnapshot } from "@/lib/server/mirror";

/** Vercel caps request bodies at 4.5 MB; a gzipped snapshot is ~100 KB per year of training. */
const MAX_BYTES = 4 * 1024 * 1024;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What's backed up, without the backup itself: lets a new phone offer "Restore". */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  const [row] = await db()
    .select({ createdAt: schema.backups.createdAt, bytes: schema.backups.bytes, sessions: schema.backups.sessions })
    .from(schema.backups)
    .where(and(eq(schema.backups.userId, userId), eq(schema.backups.slot, 0)));
  return Response.json(row ? { exists: true, at: row.createdAt.getTime(), bytes: row.bytes, sessions: row.sessions } : { exists: false });
}

/**
 * The daily backup: a gzipped snapshot in the body. The previous latest becomes slot 1 and the
 * new one slot 0, atomically, so there are always at most two per person. For the owner
 * (`HEALTH_OWNER_EMAIL`) the same batch mirrors the snapshot's sessions into `sessions`.
 */
export async function PUT(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length === 0 || body.length > MAX_BYTES) return Response.json({ error: "That backup is empty or too large." }, { status: 413 });
  // gzip magic number: refuse anything that isn't a compressed snapshot.
  if (body[0] !== 0x1f || body[1] !== 0x8b) return Response.json({ error: "Not a snapshot." }, { status: 400 });

  const sessions = Math.max(0, Math.min(1_000_000, Number(req.headers.get("x-sessions")) || 0));
  const trained = req.headers.get("x-last-trained");
  const sealed = seal(body);
  const snapshot = isHealthOwner(session.user?.email) ? unpackSnapshot(body) : null;
  const mirror = snapshot ? mirrorStatements(userId, sessionRows(userId, snapshot.sessions)) : [];
  const d = db();
  await d.batch([
    d.delete(schema.backups).where(and(eq(schema.backups.userId, userId), eq(schema.backups.slot, 1))),
    d.update(schema.backups).set({ slot: 1 }).where(and(eq(schema.backups.userId, userId), eq(schema.backups.slot, 0))),
    d.insert(schema.backups).values({ userId, slot: 0, data: sealed, bytes: body.length, sessions }),
    d.update(schema.users).set({ lastTrainedOn: trained && DAY.test(trained) ? trained : null }).where(eq(schema.users.id, userId)),
    ...mirror,
  ]);
  return Response.json({ ok: true, at: Date.now(), mirrored: snapshot ? snapshot.sessions.length : null });
}
