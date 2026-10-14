import webpush from "web-push";
import { eq } from "drizzle-orm";
import { db, schema } from "./db";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;

/** Push is optional: without VAPID keys every send is a no-op, so the app still works. */
export function pushConfigured(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:amadora@example.com", pub, priv);
  configured = true;
  return true;
}

/**
 * Sends to every device a person subscribed. A subscription the push service reports gone
 * (404/410: app deleted, permission revoked) is removed. Never throws: a reminder is a nudge.
 * Payloads carry no workout data — the lock screen is public.
 */
export async function sendTo(userId: string, payload: PushPayload): Promise<number> {
  if (!pushConfigured()) return 0;
  const subs = await db().select().from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.userId, userId));
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 3 });
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db().delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.endpoint, s.endpoint));
        else console.error("push failed", status, (err as Error).message);
      }
    }),
  );
  return sent;
}

/** A few ways to say it, so the same words don't fade into the background. */
const NUDGES = [
  "Your session is ready when you are.",
  "A little today keeps the streak going.",
  "Today's workout is waiting — start with the warm-up.",
  "Time to move. Even a short session counts.",
];

export function nudge(day: string): PushPayload {
  const i = [...day].reduce((a, c) => a + c.charCodeAt(0), 0) % NUDGES.length;
  return { title: "Amadora", body: NUDGES[i], url: "/today", tag: "daily-reminder" };
}
