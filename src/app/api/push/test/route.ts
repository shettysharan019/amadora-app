import { currentUserId } from "@/auth";
import { sendTo } from "@/lib/server/push";

export async function POST() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  const sent = await sendTo(userId, { title: "Reminders are on", body: "This is what your daily nudge will look like.", url: "/settings", tag: "test" });
  return Response.json({ ok: sent > 0, sent });
}
