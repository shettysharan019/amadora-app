"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { dayKey } from "@/lib/dates";
import { load, useStore, actions } from "@/lib/store/store";
import { backupIfDue } from "@/lib/sync/client";
import { cn } from "@/lib/cn";
import { LogoMark } from "@/components/brand/logo";

/** Today's day key on the phone's calendar. Re-reads when the app comes back to the front. */
function subscribeClock(cb: () => void) {
  const id = window.setInterval(cb, 60_000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
  };
}
export function useToday(): string {
  return useSyncExternalStore(subscribeClock, () => dayKey(Date.now()), () => "");
}

/** The hour on the phone's clock (0–23), for greetings. -1 before hydration. */
export function useHour(): number {
  return useSyncExternalStore(subscribeClock, () => new Date().getHours(), () => -1);
}

/**
 * Loads the phone's data before anything renders. Without a profile, everything except
 * onboarding sends you to it. Once loaded (and on every return to the app), the daily backup
 * runs if it's due — in the background, never blocking.
 */
export function Gate({ children, needsProfile = true }: { children: ReactNode; needsProfile?: boolean }) {
  const { ready, data, error } = useStore();
  const router = useRouter();

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (ready && needsProfile && !data.profile) router.replace("/welcome");
  }, [ready, needsProfile, data.profile, router]);

  useEffect(() => {
    if (!ready || !data.profile) return;
    void backupIfDue();
    const onShow = () => document.visibilityState === "visible" && void backupIfDue();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("online", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("online", onShow);
    };
  }, [ready, data.profile]);

  if (!ready || (needsProfile && !data.profile)) {
    return <Splash />;
  }
  return (
    <>
      {error ? (
        <div role="alert" className={cn("pt-safe fixed inset-x-0 top-0 z-50 bg-danger-fill text-white")}>
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-2 text-subhead">
            <p className="flex-1">{error}</p>
            <button type="button" className="font-semibold" onClick={() => actions.dismissError()}>
              OK
            </button>
          </div>
        </div>
      ) : null}
      {children}
    </>
  );
}

/** While the phone's data loads (a blink, usually): the mark, centred. */
export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas" aria-busy="true">
      <LogoMark height={64} label="Amadora is loading" className="animate-[fade-in_400ms_ease-out]" />
    </div>
  );
}
