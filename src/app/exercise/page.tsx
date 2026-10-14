"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronLeft, Circle, Clock, Dumbbell, House, SignalHigh } from "lucide-react";
import { Gate } from "@/components/app/gate";
import { Page } from "@/components/ui/nav";
import { EmptyState, Row, Tag } from "@/components/ui/list";
import { Button } from "@/components/ui/controls";
import { Blobs } from "@/components/ui/blobs";
import { Figure } from "@/components/figure/figure";
import { BodyMap } from "@/components/body/body-map";
import { setsText } from "@/components/workout/session-text";
import { EXERCISE_BY_ID, JOINT_NAMES, MUSCLE_NAMES, TRACK_NAMES, exercise, type Muscle } from "@/lib/exercises/catalog";
import { deriveStates } from "@/lib/engine/progression";
import { allowed, ladderFor, rangeFor, tempoScale } from "@/lib/engine/rx";
import { formatShort } from "@/lib/dates";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/cn";

export default function ExercisePage() {
  return (
    <Gate>
      <Suspense>
        <ExerciseView />
      </Suspense>
    </Gate>
  );
}

const TABS = ["About", "Muscles", "Progression", "History"] as const;
type TabName = (typeof TABS)[number];

const ROLE_TAG = { strength: "Strength", conditioning: "Cardio", warmup: "Warm-up", cooldown: "Stretch" } as const;

/** One exercise, the concept's detail screen: always dark, the figure over the blobs, then tabs. */
function ExerciseView() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { data } = useStore();
  const p = data.profile!;
  const ex = EXERCISE_BY_ID[id];
  const [tab, setTab] = useState<TabName>("About");
  const states = useMemo(() => deriveStates(data), [data]);
  const history = useMemo(
    () =>
      data.sessions
        .flatMap((s) => s.entries.filter((e) => e.exerciseId === id && !e.circuit).map((e) => ({ date: s.date, entry: e })))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [data.sessions, id],
  );

  if (!ex)
    return (
      <div className="min-h-dvh bg-canvas">
        <Page className="pt-safe">
          <EmptyState icon={Dumbbell} title="Exercise not found" action={<Button href="/exercises">All exercises</Button>} />
        </Page>
      </div>
    );

  const state = ex.track ? states[ex.track] : undefined;
  const ladder = ex.track ? ladderFor(ex.track, p) : [];
  const here = ladder.indexOf(state?.exerciseId ?? "");
  const rung = ladder.indexOf(ex.id);
  const range = rangeFor(ex, p.goal);
  const can = allowed(ex, p);
  const blocked = ex.stress?.filter((j) => p.problemAreas.includes(j)) ?? [];
  const main = (Object.entries(ex.muscles) as [Muscle, number][]).filter(([, w]) => w >= 0.8).map(([m]) => MUSCLE_NAMES[m]);
  const tabs = TABS.filter((t) => (t === "Muscles" ? Object.keys(ex.muscles).length > 0 : t === "Progression" ? ladder.length > 1 : t === "History" ? history.length > 0 : true));
  const gear = ex.needs === "bar" ? "Pull-up bar" : ex.needs === "dumbbells" ? "Dumbbells" : ex.uses ? (ex.uses === "door" ? "Door frame" : ex.uses[0].toUpperCase() + ex.uses.slice(1)) : "No equipment";

  return (
    <div className="min-h-dvh bg-canvas">
      <Page className="pt-safe">
        <header className="flex h-14 items-center">
          <button type="button" onClick={() => router.back()} aria-label="Back" className="-ml-1 flex size-10 items-center justify-center rounded-full bg-surface text-label shadow-float active:bg-fill">
            <ChevronLeft className="size-6" strokeWidth={2.2} aria-hidden />
          </button>
        </header>

        <Tag>{ex.track ? TRACK_NAMES[ex.track] : ROLE_TAG[ex.role]}</Tag>
        <h1 className="mt-3 text-display">{ex.name}</h1>
        {main.length ? <p className="mt-2 text-callout text-label-2">Works your {main.join(", ").toLowerCase()}.</p> : null}
        <div className="relative -mx-4 mt-2 overflow-hidden px-4 pb-3">
          <Blobs />
          <div className="relative">
            <Figure id={ex.id} speed={tempoScale(p.goal)} halo="var(--c-canvas)" label={`${ex.name} demonstration`} />
          </div>
        </div>

        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-separator pb-4 text-subhead">
          <li className="flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden />
            {ex.measure === "hold" ? `${range.lo}–${range.hi} s` : `${range.lo}–${range.hi} reps${ex.perSide ? "/side" : ""}`}
          </li>
          {rung >= 0 && ladder.length > 1 ? (
            <li className="flex items-center gap-1.5">
              <SignalHigh className="size-4" aria-hidden />
              Level {rung + 1} of {ladder.length}
            </li>
          ) : null}
          <li className="flex items-center gap-1.5">
            {ex.needs || ex.uses ? <Dumbbell className="size-4" aria-hidden /> : <House className="size-4" aria-hidden />}
            {gear}
          </li>
        </ul>

        {!can ? (
          <p className="mt-4 rounded-[16px] bg-danger-soft px-4 py-3 text-subhead text-danger-ink">
            {blocked.length ? `Left out of your plan because of your ${blocked.map((j) => JOINT_NAMES[j].toLowerCase()).join(" and ")}.` : ex.needs === "bar" ? "Add a pull-up bar in Settings to use this." : "Add dumbbells in Settings to use this."}
          </p>
        ) : null}

        <div role="tablist" aria-label="Exercise details" className="mt-4 flex gap-5 overflow-x-auto [scrollbar-width:none]">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn("shrink-0 border-b-[3px] pb-2 text-callout", tab === t ? "border-primary font-semibold text-accent-ink" : "border-transparent text-label-2")}
            >
              {t}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="mt-4">
          {tab === "About" ? (
            <>
              <ol className="flex flex-col gap-3">
                {ex.cues.map((c, i) => (
                  <li key={c} className="flex items-start gap-3 text-body">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[14px] font-semibold text-accent-ink" aria-hidden>
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{c}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-subhead text-label-2">Move at the figure&apos;s pace and stop each set with 2–3 good reps left.</p>
            </>
          ) : null}

          {tab === "Muscles" ? (
            <div className="rounded-[var(--radius-card)] bg-surface p-4">
              <BodyMap mode="worked" values={ex.muscles} />
            </div>
          ) : null}

          {tab === "Progression" ? (
            <>
              <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
                {ladder.map((lid, i) => {
                  const e = exercise(lid);
                  const isHere = i === here;
                  return (
                    <li key={lid} className="border-b border-separator last:border-0">
                      <Link href={`/exercise?id=${lid}`} replace className={cn("flex min-h-12 items-center gap-3 px-4 py-2.5 active:bg-fill", lid === ex.id && "bg-raised")}>
                        {i <= here ? <CheckCircle2 className={cn("size-5 shrink-0", isHere ? "text-accent-ink" : "text-label-2")} aria-hidden /> : <Circle className="size-5 shrink-0 text-label-3" aria-hidden />}
                        <span className="flex-1 text-body">{e.name}</span>
                        {isHere ? (
                          <span className="rounded-full bg-primary px-2.5 py-0.5 text-caption font-semibold text-on-primary tabular">
                            You&apos;re here · {state!.target}
                            {e.measure === "hold" ? " s" : ""}
                          </span>
                        ) : i < here ? (
                          <span className="text-subhead text-label-2">Done</span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 px-1 text-footnote text-label-2">Beat the top of the range with reps to spare and the plan moves you up a level.</p>
            </>
          ) : null}

          {tab === "History" ? (
            <div className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
              {history.map((h, i) => (
                <Row key={i} title={formatShort(h.date)} value={setsText(h.entry)} />
              ))}
            </div>
          ) : null}
        </div>
      </Page>
    </div>
  );
}
