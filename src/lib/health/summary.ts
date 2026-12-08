/**
 * The Today health card: what the server sends and when the phone asks for it again. Shared by
 * the route and the client, so it holds no server or browser code. See docs/arch-health.md.
 */
import { dayKey, minuteOfDay } from "@/lib/dates";
import type { SessionKind } from "@/lib/store/types";

export type HealthSummary = {
  /** When the server last received a payload from HC Webhook. */
  lastPayloadAt: number | null;
  /** The longest sleep that ended on `day` (a night belongs to the day you woke up). */
  sleep: { asleepMin: number; deepMin: number | null; remMin: number | null; start: number; end: number } | null;
  /** The latest resting heart rate in the last 36 hours, against its 28-day average. */
  restingHr: { bpm: number; at: number; avg28d: number | null } | null;
  /** The latest guided Amadora session in the last 7 days, with the watch's heart rate in its window. */
  lastSession: { id: string; kind: SessionKind; day: string; minutes: number; avgBpm: number | null; maxBpm: number | null } | null;
};

export type SummaryResponse = { available: false } | { available: true; summary: HealthSummary };

/** One row from the summary query; numbers may arrive as strings from Postgres numerics. */
export type SummaryRow = {
  last_payload_at: string | Date | null;
  sleep_start: string | Date | null;
  sleep_end: string | Date | null;
  asleep_s: number | string | null;
  deep_s: number | string | null;
  rem_s: number | string | null;
  rhr: number | string | null;
  rhr_at: string | Date | null;
  rhr_avg28: number | string | null;
  s_id: string | null;
  s_kind: string | null;
  s_day: string | null;
  s_start: string | Date | null;
  s_end: string | Date | null;
  hr_avg: number | string | null;
  hr_max: number | string | null;
};

const num = (v: number | string | null) => (v === null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const ms = (v: string | Date | null) => (v === null ? null : new Date(v).getTime());
const min = (s: number | string | null) => (num(s) === null ? null : Math.round(num(s)! / 60));

export function toSummary(r: SummaryRow): HealthSummary {
  const sleepEnd = ms(r.sleep_end);
  const sStart = ms(r.s_start);
  const sEnd = ms(r.s_end);
  return {
    lastPayloadAt: ms(r.last_payload_at),
    sleep:
      sleepEnd !== null && ms(r.sleep_start) !== null && num(r.asleep_s) !== null
        ? { asleepMin: min(r.asleep_s)!, deepMin: min(r.deep_s), remMin: min(r.rem_s), start: ms(r.sleep_start)!, end: sleepEnd }
        : null,
    restingHr: num(r.rhr) !== null && ms(r.rhr_at) !== null ? { bpm: Math.round(num(r.rhr)!), at: ms(r.rhr_at)!, avg28d: num(r.rhr_avg28) === null ? null : Math.round(num(r.rhr_avg28)!) } : null,
    lastSession:
      r.s_id && r.s_kind && r.s_day && sStart !== null && sEnd !== null
        ? {
            id: r.s_id,
            kind: r.s_kind as SessionKind,
            day: r.s_day,
            minutes: Math.round((sEnd - sStart) / 60_000),
            avgBpm: num(r.hr_avg) === null ? null : Math.round(num(r.hr_avg)!),
            maxBpm: num(r.hr_max) === null ? null : Math.round(num(r.hr_max)!),
          }
        : null,
  };
}

/** HC Webhook's daily sync runs at 07:00; give it a quarter of an hour to land. */
export const DAILY_READY_MINUTE = 7 * 60 + 15;

/**
 * Whether the card should ask the server on its own: once a day, after the morning sync has
 * landed. Anything more is the person tapping "Sync now" (AGENTS.md #7: Neon wakes rarely).
 */
export function summaryDue(fetchedAt: number | null, now: number, zone?: string): boolean {
  if (fetchedAt === null) return true;
  if (minuteOfDay(now, zone) < DAILY_READY_MINUTE) return false;
  if (dayKey(fetchedAt, zone) !== dayKey(now, zone)) return true;
  return minuteOfDay(fetchedAt, zone) < DAILY_READY_MINUTE;
}
