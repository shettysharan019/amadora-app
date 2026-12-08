/**
 * Every date in Amadora goes through here. A "day" is a `YYYY-MM-DD` key on the phone's own
 * calendar (its time zone), because a friend in another country trains on their own Monday.
 * Day arithmetic happens on keys at noon UTC, so daylight-saving changes never skip a day.
 */

export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

const keyFormat = new Map<string, Intl.DateTimeFormat>();
function keyFormatter(zone: string) {
  let f = keyFormat.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
    keyFormat.set(zone, f);
  }
  return f;
}

/** The calendar day a moment falls on, in `zone` (the phone's by default). */
export function dayKey(ms: number, zone = deviceZone()): string {
  return keyFormatter(zone).format(new Date(ms));
}

const noon = (key: string) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10), 12);

export function addDays(key: string, n: number): string {
  return new Date(noon(key) + n * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((noon(to) - noon(from)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(key: string): number {
  return new Date(noon(key)).getUTCDay();
}

/** Weeks start on Monday. */
export function weekStart(key: string): string {
  return addDays(key, -((weekday(key) + 6) % 7));
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...opts });
const F = {
  long: fmt({ weekday: "long", day: "numeric", month: "long" }),
  short: fmt({ weekday: "short", day: "numeric", month: "short" }),
  dayMonth: fmt({ day: "numeric", month: "short" }),
  month: fmt({ month: "short" }),
  weekdayShort: fmt({ weekday: "short" }),
  weekdayNarrow: fmt({ weekday: "narrow" }),
};

/** "Monday, 12 October" */
export const formatLong = (key: string) => F.long.format(noon(key));
/** "Mon, 12 Oct" */
export const formatShort = (key: string) => F.short.format(noon(key));
/** "12 Oct" */
export const formatDayMonth = (key: string) => F.dayMonth.format(noon(key));
export const formatMonth = (key: string) => F.month.format(noon(key));
export const formatWeekday = (key: string) => F.weekdayShort.format(noon(key));
export const formatWeekdayNarrow = (key: string) => F.weekdayNarrow.format(noon(key));

/** Names for 0–6 (Sunday first), in the phone's language. */
export function weekdayNames(style: "short" | "narrow" | "long" = "short"): string[] {
  const f = fmt({ weekday: style });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => f.format(Date.UTC(2023, 0, 1 + i, 12)));
}

/** "Today", "Yesterday", or "Mon, 12 Oct". */
export function relativeDay(key: string, today: string): string {
  const d = daysBetween(key, today);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  return formatShort(key);
}

/** A clock time on the phone, e.g. "7:30 am". */
export function formatTime(ms: number, zone = deviceZone()): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(new Date(ms));
}

/** Minutes since midnight on the phone's clock (0–1439), in `zone`. */
export function minuteOfDay(ms: number, zone = deviceZone()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

/** "HH:MM" (24h, as stored) shown the phone's way. */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", hour: "numeric", minute: "2-digit" }).format(Date.UTC(2023, 0, 1, h, m));
}

/** "4 min", "1 h 05 min". */
export function formatDuration(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

/** "0:45", "1:30" for timers. */
export function formatClockSeconds(s: number): string {
  const v = Math.max(0, Math.ceil(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
}
