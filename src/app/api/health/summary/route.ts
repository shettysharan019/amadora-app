import { auth } from "@/auth";
import { db } from "@/lib/server/db";
import { isHealthOwner } from "@/lib/server/mirror";
import { summaryQuery } from "@/lib/server/health";
import { toSummary, type SummaryResponse, type SummaryRow } from "@/lib/health/summary";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function validZone(tz: string | null): tz is string {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Postgres "relation does not exist": health-pipeline's schema isn't in this database yet. */
function missingTable(e: unknown): boolean {
  for (let c: unknown = e; c; c = (c as { cause?: unknown }).cause) if ((c as { code?: string }).code === "42P01") return true;
  return false;
}

/**
 * The Today health card for the owner: last night's sleep, resting heart rate and the heart rate
 * during the latest Amadora session. Read from the `health` schema that health-pipeline fills.
 * One query, so a tap wakes Neon once. `day` and `tz` are the phone's (AGENTS.md #8).
 */
export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!isHealthOwner(session.user?.email)) return Response.json({ error: "Watch data is only for the owner of this app." }, { status: 403 });

  const url = new URL(req.url);
  const day = url.searchParams.get("day");
  const tz = url.searchParams.get("tz");
  if (!day || !DAY.test(day) || !validZone(tz)) return Response.json({ error: "Bad day or time zone." }, { status: 400 });

  try {
    const res = await db().execute(summaryQuery(userId, day, tz));
    const row = (res.rows as SummaryRow[])[0];
    const body: SummaryResponse = { available: true, summary: toSummary(row) };
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (missingTable(e)) return Response.json({ available: false } satisfies SummaryResponse, { headers: { "Cache-Control": "no-store" } });
    console.error("health summary failed", e instanceof Error ? e.name : "unknown");
    return Response.json({ error: "Couldn't read your watch data. Try again in a minute." }, { status: 500 });
  }
}
