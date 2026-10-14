import { eq } from "drizzle-orm";
import { currentUserId } from "@/auth";
import { db, schema } from "@/lib/server/db";
import { cronConfigured, deleteJob } from "@/lib/server/cronjob";

/** Delete everything the server holds about this person: backups, push endpoints, reminder, account. */
export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  const [reminder] = await db().select().from(schema.reminders).where(eq(schema.reminders.userId, userId));
  if (reminder?.cronJobId && cronConfigured()) await deleteJob(reminder.cronJobId).catch((e) => console.error(e));
  // Every other table cascades from users.
  await db().delete(schema.users).where(eq(schema.users.id, userId));
  return Response.json({ ok: true });
}
