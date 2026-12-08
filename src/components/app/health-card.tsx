"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ChevronRight, HeartPulse, Moon, RefreshCw, Watch } from "lucide-react";
import { Card, CardHeader, IconTile } from "@/components/ui/list";
import { Button } from "@/components/ui/controls";
import { HEALTH } from "@/lib/copy";
import { dayKey, deviceZone, formatDayMonth, formatDuration, formatTime, relativeDay } from "@/lib/dates";
import { KIND_TITLES } from "@/lib/engine/plan";
import { fetchSummary, getWatchSync, readCard, triggerPhoneSync, writeCard, type CardCache } from "@/lib/health/client";
import { summaryDue, type HealthSummary } from "@/lib/health/summary";
import { cn } from "@/lib/cn";

/** "07:02" today, "6 Dec, 21:40" on another day. */
function when(ms: number, today: string): string {
  const d = dayKey(ms);
  return d === today ? formatTime(ms) : `${formatDayMonth(d)}, ${formatTime(ms)}`;
}

/**
 * The owner's watch data on Today: last night's sleep, resting heart rate and the heart rate in the
 * latest workout. Checks the server once a day after the 07:00 sync lands, and when "Sync now" is
 * tapped; otherwise it shows the copy saved on this phone. Hidden for anyone but the owner.
 */
export function HealthCard({ today }: { today: string }) {
  const [card, setCard] = useState<CardCache | null>(() => readCard());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  function save(next: CardCache) {
    writeCard(next);
    setCard(next);
  }

  // Once a day, after the 07:00 sync has landed (AGENTS.md #7). State changes only when the answer arrives.
  useEffect(() => {
    if (!summaryDue(readCard()?.fetchedAt ?? null, Date.now())) return;
    let live = true;
    void fetchSummary(today, deviceZone()).then((r) => {
      if (!live) return;
      if (r.ok) save({ fetchedAt: Date.now(), response: r.response });
      else if (r.reason !== "signed-out") setNote(r.reason === "offline" ? HEALTH.offline : HEALTH.fetchFailed);
    });
    return () => {
      live = false;
    };
  }, [today]);

  /** "Sync now": start HC Webhook on this phone when it's set up, then read the latest from the server. */
  async function syncNow() {
    setBusy(true);
    setNote(null);
    const watch = getWatchSync();
    const trigger = watch.enabled ? await triggerPhoneSync(watch) : "off";
    const r = await fetchSummary(today, deviceZone());
    if (r.ok) {
      save({ fetchedAt: Date.now(), response: r.response });
      setNote(HEALTH.result[trigger]);
    } else setNote(r.reason === "offline" ? HEALTH.offline : HEALTH.fetchFailed);
    setBusy(false);
  }

  const response = card?.response;
  if (response && "notOwner" in response) return null;

  const summary = response?.available ? response.summary : null;
  const empty = response && (!response.available || isEmpty(response.summary));

  return (
    <Card className="mt-5">
      <section aria-labelledby="watch-title">
        <CardHeader
          title={<span id="watch-title">{HEALTH.title}</span>}
          action={
            <Button size="sm" variant="tinted" onClick={() => void syncNow()} disabled={busy} className="shrink-0">
              <RefreshCw className={cn("size-4", busy && "motion-safe:animate-spin")} strokeWidth={2.4} aria-hidden />
              {busy ? HEALTH.syncing : HEALTH.syncNow}
            </Button>
          }
        />

        {!response ? (
          <p className="text-subhead text-label-2">{note ? null : HEALTH.loading}</p>
        ) : empty ? (
          <div className="flex items-start gap-3">
            <IconTile icon={Watch} />
            <div className="min-w-0">
              <p className="text-headline">{HEALTH.emptyTitle}</p>
              <p className="mt-0.5 text-subhead text-label-2">{HEALTH.emptyBody}</p>
            </div>
          </div>
        ) : summary ? (
          <Rows summary={summary} today={today} />
        ) : null}

        <p className="mt-3 text-footnote text-label-2 tabular" aria-live="polite">
          {note ? <span className="block text-label">{note}</span> : null}
          {summary?.lastPayloadAt ? HEALTH.watchSent(when(summary.lastPayloadAt, today)) : null}
          {summary?.lastPayloadAt && card ? " · " : null}
          {card ? HEALTH.updated(when(card.fetchedAt, today)) : null}
        </p>
      </section>
    </Card>
  );
}

const isEmpty = (s: HealthSummary) => !s.lastPayloadAt && !s.sleep && !s.restingHr && !s.lastSession;

function Rows({ summary: s, today }: { summary: HealthSummary; today: string }) {
  const stages = s.sleep && (s.sleep.deepMin !== null || s.sleep.remMin !== null)
    ? [s.sleep.deepMin !== null ? `Deep ${formatDuration(s.sleep.deepMin * 60)}` : null, s.sleep.remMin !== null ? `REM ${formatDuration(s.sleep.remMin * 60)}` : null].filter(Boolean).join(" · ")
    : null;
  return (
    <ul className="flex flex-col gap-3">
      <Item icon={Moon} label={HEALTH.sleep} value={s.sleep ? formatDuration(s.sleep.asleepMin * 60) : "–"}>
        {s.sleep ? (stages ?? `${formatTime(s.sleep.start)} – ${formatTime(s.sleep.end)}`) : HEALTH.noSleep}
      </Item>
      <Item icon={HeartPulse} label={HEALTH.restingHr} value={s.restingHr ? `${s.restingHr.bpm} bpm` : "–"}>
        {s.restingHr ? (s.restingHr.avg28d !== null ? `28-day average ${s.restingHr.avg28d} bpm` : when(s.restingHr.at, today)) : HEALTH.noRestingHr}
      </Item>
      {s.lastSession ? (
        <li>
          <Link href={`/session?id=${encodeURIComponent(s.lastSession.id)}`} className="flex items-center gap-3 active:opacity-70">
            <IconTile icon={Activity} />
            <span className="min-w-0 flex-1">
              <span className="block text-footnote text-label-2">
                {HEALTH.lastWorkout} · {relativeDay(s.lastSession.day, today)}
              </span>
              <span className="block text-headline">
                {KIND_TITLES[s.lastSession.kind]} · {formatDuration(s.lastSession.minutes * 60)}
              </span>
              <span className="block text-subhead text-label-2 tabular">
                {s.lastSession.avgBpm !== null ? `Average ${s.lastSession.avgBpm} bpm · peak ${s.lastSession.maxBpm} bpm` : HEALTH.noWorkoutHr}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-label-3" aria-hidden />
          </Link>
        </li>
      ) : (
        <Item icon={Activity} label={HEALTH.lastWorkout} value="–">
          {HEALTH.noRecentWorkout}
        </Item>
      )}
    </ul>
  );
}

function Item({ icon, label, value, children }: { icon: typeof Moon; label: string; value: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <IconTile icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-footnote text-label-2">{label}</span>
        <span className="block text-headline tabular">{value}</span>
        <span className="block text-subhead text-label-2 tabular">{children}</span>
      </span>
    </li>
  );
}
