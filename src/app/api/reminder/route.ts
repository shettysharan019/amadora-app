import { eq } from "drizzle-orm";
import { z } from "zod";
import { currentUserId } from "@/auth";
import { db, schema } from "@/lib/server/db";
import { cronConfigured, deleteJob, upsertJob } from "@/lib/server/cronjob";
import { pushConfigured } from "@/lib/server/push";

const input = z.object({
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timeZone: z.string().min(1).max(64),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  enabled: z.boolean(),
});

/** Whether reminders can work on this deployment, and this person's current setting. */
export async function GET() {
  const available = cronConfigured() && pushConfigured();
  const userId = await currentUserId();
  if (!userId) return Response.json({ available, reminder: null });
  const [row] = await db().select().from(schema.reminders).where(eq(schema.reminders.userId, userId));
  return Response.json({ available, reminder: row ? { time: row.time, timeZone: row.timeZone, days: row.days ? row.days.split(",").map(Number) : [], enabled: row.enabled } : null });
}

/** Set the time; the matching cron-job.org job is created or updated to fire exactly then. */
export async function PUT(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!cronConfigured()) return Response.json({ error: "Reminders aren't set up on this server yet." }, { status: 503 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That time doesn't look right." }, { status: 400 });
  const { time, timeZone, days, enabled } = parsed.data;
  try {
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    return Response.json({ error: "Unknown time zone." }, { status: 400 });
  }

  const [existing] = await db().select().from(schema.reminders).where(eq(schema.reminders.userId, userId));
  let jobId: number;
  try {
    jobId = await upsertJob(existing?.cronJobId ?? null, userId, time, timeZone, [...new Set(days)].sort(), enabled);
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Couldn't schedule the reminder. Try again in a minute." }, { status: 502 });
  }
  const values = { time, timeZone, days: [...new Set(days)].sort().join(","), enabled, cronJobId: jobId, updatedAt: new Date() };
  await db().insert(schema.reminders).values({ userId, ...values }).onConflictDoUpdate({ target: schema.reminders.userId, set: values });
  return Response.json({ ok: true });
}

export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  const [existing] = await db().select().from(schema.reminders).where(eq(schema.reminders.userId, userId));
  if (existing?.cronJobId && cronConfigured()) await deleteJob(existing.cronJobId).catch((e) => console.error(e));
  await db().delete(schema.reminders).where(eq(schema.reminders.userId, userId));
  return Response.json({ ok: true });
}
