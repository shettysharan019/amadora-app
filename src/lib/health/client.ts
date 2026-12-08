"use client";

/**
 * Watch data on the phone: start HC Webhook's sync on this phone, then read the summary from the
 * server. Device settings and the cached card live in localStorage, never in `Data` — they are
 * not facts about training, and the HC Webhook token must never travel in a backup or reach the
 * server. See docs/arch-health.md.
 */
import type { SummaryResponse } from "./summary";

const WATCH_KEY = "amadora.watchSync";
const CARD_KEY = "amadora.healthCard";

export type WatchSync = { enabled: boolean; port: number; token: string };
export const WATCH_DEFAULTS: WatchSync = { enabled: false, port: 8787, token: "" };

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or full: the card just isn't cached */
  }
}

export function getWatchSync(): WatchSync {
  const s = read<Partial<WatchSync>>(WATCH_KEY);
  const port = Number(s?.port);
  return {
    enabled: s?.enabled === true,
    port: Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : WATCH_DEFAULTS.port,
    token: typeof s?.token === "string" ? s.token : "",
  };
}

export function setWatchSync(s: WatchSync): void {
  write(WATCH_KEY, s);
}

export type TriggerResult = "synced" | "no-new-data" | "unreachable" | "unauthorized" | "failed";

/**
 * Asks HC Webhook on this phone to read Health Connect and post to the server now
 * (`POST /sync` on its local server; it answers once the post is done). Reaches only
 * 127.0.0.1, so it works only on the phone that runs HC Webhook.
 */
export async function triggerPhoneSync(s: WatchSync, timeoutMs = 60_000): Promise<TriggerResult> {
  let res: Response;
  try {
    res = await fetch(`http://127.0.0.1:${s.port}/sync?days=2`, {
      method: "POST",
      headers: s.token ? { Authorization: `Bearer ${s.token}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return "unreachable";
  }
  if (res.status === 401) return "unauthorized";
  if (!res.ok) return "failed";
  const body = (await res.json().catch(() => ({}))) as { result?: string };
  if (body.result === "success") return "synced";
  if (body.result === "no_data" || body.result === "no_matching_data") return "no-new-data";
  return "failed";
}

/** Quick check for Settings: is HC Webhook's local server answering with this token? */
export async function pingPhoneSync(s: WatchSync): Promise<"ok" | "unreachable" | "unauthorized"> {
  try {
    const res = await fetch(`http://127.0.0.1:${s.port}/health`, {
      headers: s.token ? { Authorization: `Bearer ${s.token}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status === 401) return "unauthorized";
    return res.ok ? "ok" : "unreachable";
  } catch {
    return "unreachable";
  }
}

export type CardCache = { fetchedAt: number; response: SummaryResponse | { notOwner: true } };

export const readCard = () => read<CardCache>(CARD_KEY);
export const writeCard = (c: CardCache) => write(CARD_KEY, c);

export type FetchResult = { ok: true; response: SummaryResponse | { notOwner: true } } | { ok: false; reason: "offline" | "signed-out" | "failed" };

export async function fetchSummary(day: string, tz: string): Promise<FetchResult> {
  let res: Response;
  try {
    res = await fetch(`/api/health/summary?day=${encodeURIComponent(day)}&tz=${encodeURIComponent(tz)}`, { cache: "no-store" });
  } catch {
    return { ok: false, reason: "offline" };
  }
  if (res.status === 401) return { ok: false, reason: "signed-out" };
  if (res.status === 403) return { ok: true, response: { notOwner: true } };
  if (!res.ok) return { ok: false, reason: "failed" };
  return { ok: true, response: (await res.json()) as SummaryResponse };
}
