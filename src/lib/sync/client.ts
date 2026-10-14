"use client";

/**
 * Everything that talks to the server, from the phone: who's signed in, the daily backup,
 * restore, push and the reminder. Each call fails quietly into a status the UI can show —
 * the app itself never depends on the network. See docs/arch-backup.md.
 */
import { actions, flushed, getData } from "@/lib/store/store";
import { fromSnapshot, gunzip, gzip, toSnapshot } from "@/lib/store/snapshot";
import type { Data } from "@/lib/store/types";

export type Account = { id: string; email: string; name: string } | null;

export async function getAccount(): Promise<Account | "offline"> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    if (!res.ok) return "offline";
    const s = (await res.json()) as { user?: { id?: string; email?: string; name?: string } } | null;
    return s?.user?.id ? { id: s.user.id, email: s.user.email ?? "", name: s.user.name ?? "" } : null;
  } catch {
    return "offline";
  }
}

/** Back up at most once every 20 hours, or now when `force`. */
const BACKUP_EVERY_MS = 20 * 60 * 60 * 1000;

export type BackupResult = "ok" | "skipped" | "signed-out" | "offline" | "failed";

let running: Promise<BackupResult> | null = null;

export function backupIfDue(force = false): Promise<BackupResult> {
  running ??= (async () => {
    try {
      const data = getData();
      if (!data.profile || !data.meta.ownerId) return "skipped";
      if (!force && data.meta.lastBackupAt && Date.now() - data.meta.lastBackupAt < BACKUP_EVERY_MS) return "skipped";
      if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
      await flushed();
      const latest = getData();
      const body = await gzip(toSnapshot(latest));
      const lastTrained = latest.sessions.length ? latest.sessions[latest.sessions.length - 1].date : "";
      const res = await fetch("/api/backup", {
        method: "PUT",
        body,
        headers: { "Content-Type": "application/gzip", "x-sessions": String(latest.sessions.length), "x-last-trained": lastTrained },
      });
      if (res.status === 401) return "signed-out";
      if (!res.ok) return "failed";
      actions.setMeta({ lastBackupAt: Date.now() });
      return "ok";
    } catch {
      return "offline";
    } finally {
      running = null;
    }
  })();
  return running;
}

export type BackupInfo = { exists: false } | { exists: true; at: number; bytes: number; sessions: number };

export async function backupInfo(): Promise<BackupInfo | null> {
  try {
    const res = await fetch("/api/backup", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as BackupInfo;
  } catch {
    return null;
  }
}

/** Downloads and unpacks the latest backup. Throws a sentence a person can act on. */
export async function fetchBackup(): Promise<Data> {
  let res: Response;
  try {
    res = await fetch("/api/backup/download", { cache: "no-store" });
  } catch {
    throw new Error("You're offline. Connect and try again.");
  }
  if (res.status === 404) throw new Error("There's no backup on this account yet.");
  if (!res.ok) throw new Error("Couldn't download your backup. Try again in a minute.");
  return fromSnapshot(await gunzip(await res.blob()));
}

// ------------------------------------------------------------------ push + reminder

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type PushSupport = "ok" | "needs-install" | "unsupported" | "blocked";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return ios && !standalone ? "needs-install" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return "ok";
}

/** Ask permission (must follow a tap), subscribe this device and save it. */
export async function enablePush(): Promise<"ok" | "denied" | "failed"> {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return "denied";
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) }));
    const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    return res.ok ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

export async function disablePush(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
    await sub.unsubscribe();
  } catch {
    /* already gone */
  }
}

export async function sendTestPush(): Promise<boolean> {
  try {
    const res = await fetch("/api/push/test", { method: "POST" });
    return res.ok && ((await res.json()) as { ok: boolean }).ok;
  } catch {
    return false;
  }
}

export type ReminderState = { available: boolean; reminder: { time: string; timeZone: string; days: number[]; enabled: boolean } | null };

export async function getReminder(): Promise<ReminderState | null> {
  try {
    const res = await fetch("/api/reminder", { cache: "no-store" });
    return res.ok ? ((await res.json()) as ReminderState) : null;
  } catch {
    return null;
  }
}

export async function saveReminder(r: { time: string; timeZone: string; days: number[]; enabled: boolean }): Promise<string | null> {
  try {
    const res = await fetch("/api/reminder", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
    if (res.ok) return null;
    return ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't save the reminder.";
  } catch {
    return "You're offline. Connect and try again.";
  }
}

export async function deleteAccount(): Promise<boolean> {
  try {
    await disablePush();
    const res = await fetch("/api/account", { method: "DELETE" });
    return res.ok;
  } catch {
    return false;
  }
}
