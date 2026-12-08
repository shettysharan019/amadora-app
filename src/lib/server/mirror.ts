/**
 * The owner's workouts, mirrored to `sessions` from the snapshot each backup already sends.
 * The phone stays the source of truth: this copy is rebuilt from it on every backup, so an edit
 * overwrites and a delete drops out. Nothing derived is stored. See docs/arch-health.md.
 */
import { gunzipSync } from "node:zlib";
import { and, eq, notInArray, sql } from "drizzle-orm";
import { fromSnapshot } from "@/lib/store/snapshot";
import type { Data, SessionLog } from "@/lib/store/types";
import { db, schema } from "./db";

/** A gzipped snapshot is capped at 4 MB; refuse anything that inflates past this (a gzip bomb). */
const MAX_INFLATED = 64 * 1024 * 1024;

/** The one account whose workouts and health data the server may hold readably. */
export function isHealthOwner(email: string | null | undefined, ownerEmail = process.env.HEALTH_OWNER_EMAIL): boolean {
  if (!email || !ownerEmail) return false;
  return email.trim().toLowerCase() === ownerEmail.trim().toLowerCase();
}

/** Unpacks a backup body. Null when it isn't a valid snapshot: the backup still stores, the mirror skips. */
export function unpackSnapshot(gzipped: Buffer): Data | null {
  try {
    return fromSnapshot(gunzipSync(gzipped, { maxOutputLength: MAX_INFLATED }).toString("utf8"));
  } catch {
    return null;
  }
}

export type SessionRow = typeof schema.sessions.$inferInsert;

/** One row per session, the same facts as `SessionLog`. Sessions with an impossible time span are skipped. */
export function sessionRows(userId: string, sessions: SessionLog[]): SessionRow[] {
  const rows: SessionRow[] = [];
  const seen = new Set<string>();
  for (const s of sessions) {
    if (seen.has(s.id) || !Number.isFinite(s.startedAt) || !Number.isFinite(s.endedAt) || s.endedAt < s.startedAt) continue;
    seen.add(s.id);
    rows.push({
      userId,
      id: s.id,
      day: s.date,
      startedAt: new Date(s.startedAt),
      endedAt: new Date(s.endedAt),
      kind: s.kind,
      rotation: s.rotation,
      variant: s.variant ?? null,
      source: s.source,
      warmup: s.warmup ?? null,
      cooldown: s.cooldown ?? null,
      readinessSleep: s.readiness?.sleep ?? null,
      readinessSoreness: s.readiness?.soreness ?? null,
      entries: s.entries,
    });
  }
  return rows;
}

/**
 * The statements that make the server copy match `rows`, for one `db.batch` with the backup.
 * An empty snapshot never wipes the mirror: a fresh phone backs up before it restores.
 */
export function mirrorStatements(userId: string, rows: SessionRow[]) {
  if (!rows.length) return [];
  const d = db();
  const t = schema.sessions;
  return [
    d.delete(t).where(and(eq(t.userId, userId), notInArray(t.id, rows.map((r) => r.id)))),
    d
      .insert(t)
      .values(rows)
      .onConflictDoUpdate({
        target: [t.userId, t.id],
        set: {
          day: sql`excluded.day`,
          startedAt: sql`excluded.started_at`,
          endedAt: sql`excluded.ended_at`,
          kind: sql`excluded.kind`,
          rotation: sql`excluded.rotation`,
          variant: sql`excluded.variant`,
          source: sql`excluded.source`,
          warmup: sql`excluded.warmup`,
          cooldown: sql`excluded.cooldown`,
          readinessSleep: sql`excluded.readiness_sleep`,
          readinessSoreness: sql`excluded.readiness_soreness`,
          entries: sql`excluded.entries`,
          syncedAt: sql`now()`,
        },
      }),
  ] as const;
}
