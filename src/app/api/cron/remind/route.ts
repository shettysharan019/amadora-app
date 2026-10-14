import { eq } from "drizzle-orm";
import { timingSafeEqual } from "node:crypto";
import { db, schema } from "@/lib/server/db";
import { nudge, sendTo } from "@/lib/server/push";

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const want = `Bearer ${secret}`;
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

/**
 * Called by this person's cron-job.org job at their reminder minute (only on their training
 * days). Stays quiet if they've already trained today on their own calendar.
 */
async function handle(req: Request) {
  if (!authorised(req)) return Response.json({ error: "Unauthorised" }, { status: 401 });
  const userId = new URL(req.url).searchParams.get("u");
  if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) return Response.json({ error: "Bad user" }, { status: 400 });

  const [row] = await db()
    .select({ enabled: schema.reminders.enabled, timeZone: schema.reminders.timeZone, lastTrainedOn: schema.users.lastTrainedOn })
    .from(schema.reminders)
    .innerJoin(schema.users, eq(schema.users.id, schema.reminders.userId))
    .where(eq(schema.reminders.userId, userId));
  if (!row || !row.enabled) return Response.json({ skipped: "no reminder" });

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: row.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (row.lastTrainedOn === today) return Response.json({ skipped: "already trained" });
  const sent = await sendTo(userId, nudge(today));
  return Response.json({ sent });
}

export const GET = handle;
export const POST = handle;
