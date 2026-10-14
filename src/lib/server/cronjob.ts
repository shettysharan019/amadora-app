/**
 * Reminders are scheduled at cron-job.org, one job per person, at their time, in their time
 * zone, on their training days only. The job calls /api/cron/remind at that minute, which is
 * the only moment the database wakes for a reminder — a per-minute "who's due?" check would keep
 * Neon awake all month. API: https://docs.cron-job.org/rest-api.html (100 calls/day free).
 */
import { requireEnv } from "./env";

const API = "https://api.cron-job.org";

export const cronConfigured = () => !!process.env.CRONJOB_API_KEY && !!process.env.CRON_SECRET && !!process.env.APP_URL;

async function call(method: "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${requireEnv("CRONJOB_API_KEY")}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && !(method === "DELETE" && res.status === 404)) throw new Error(`cron-job.org ${method} ${path} → ${res.status}`);
  return res.status === 204 ? {} : res.json().catch(() => ({}));
}

function job(userId: string, time: string, timeZone: string, days: number[], enabled: boolean) {
  const [h, m] = time.split(":").map(Number);
  return {
    url: `${requireEnv("APP_URL").replace(/\/$/, "")}/api/cron/remind?u=${userId}`,
    title: `amadora reminder ${userId.slice(0, 8)}`,
    enabled: enabled && days.length > 0,
    saveResponses: false,
    requestTimeout: 30,
    requestMethod: 1,
    schedule: { timezone: timeZone, expiresAt: 0, hours: [h], minutes: [m], mdays: [-1], months: [-1], wdays: days.length ? days : [-1] },
    extendedData: { headers: { Authorization: `Bearer ${requireEnv("CRON_SECRET")}` }, body: "" },
  };
}

/** Create or update a person's job. Returns its id. */
export async function upsertJob(existingId: number | null, userId: string, time: string, timeZone: string, days: number[], enabled: boolean): Promise<number> {
  const body = { job: job(userId, time, timeZone, days, enabled) };
  if (existingId) {
    await call("PATCH", `/jobs/${existingId}`, body);
    return existingId;
  }
  const res = (await call("PUT", "/jobs", body)) as { jobId?: number };
  if (!res.jobId) throw new Error("cron-job.org did not return a job id");
  return res.jobId;
}

export async function deleteJob(id: number): Promise<void> {
  await call("DELETE", `/jobs/${id}`);
}
