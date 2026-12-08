"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Check, ChevronDown, ChevronRight, Flame, Moon, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { useHour, useToday } from "@/components/app/gate";
import { NavBar, Page } from "@/components/ui/nav";
import { Logo } from "@/components/brand/logo";
import { ProfileButton } from "@/components/app/profile-button";
import { HealthCard } from "@/components/app/health-card";
import { Card, CardHeader, IconTile, SeeAll } from "@/components/ui/list";
import { Button, Segmented } from "@/components/ui/controls";
import { Rings } from "@/components/ui/ring";
import { Sheet } from "@/components/ui/sheet";
import { Figure } from "@/components/figure/figure";
import { PlanList } from "@/components/workout/plan-list";
import { COPY, SLEEP, SORENESS, greeting } from "@/lib/copy";
import { MUSCLE_NAMES, exercise } from "@/lib/exercises/catalog";
import { KIND_TITLES, isTrainingDay, nextRotation, planFor, planToday, readinessEffect, rotationFor, trainingDays, type Plan } from "@/lib/engine/plan";
import { recap, streak, testDue } from "@/lib/engine/insights";
import { scoreLabel, scoresOn } from "@/lib/engine/scores";
import { addDays, formatDuration, formatLong, formatWeekday, relativeDay, weekStart, weekday } from "@/lib/dates";
import { actions, useStore } from "@/lib/store/store";
import type { Minutes, Readiness, SessionKind } from "@/lib/store/types";
import { startPlan, startTest } from "@/lib/workout/start";
import { cn } from "@/lib/cn";


export default function TodayPage() {
  const { data, active } = useStore();
  const today = useToday();
  const hour = useHour();
  const router = useRouter();
  const p = data.profile!;
  const [minutes, setMinutes] = useState<Minutes>(p.minutes);
  const [checkIn, setCheckIn] = useState<null | "plan" | "anyway" | "stretch">(null);
  const [showList, setShowList] = useState(false);
  const [sleep, setSleep] = useState<Readiness["sleep"]>(2);
  const [soreness, setSoreness] = useState<Readiness["soreness"]>(1);

  const view = useMemo(() => {
    if (!today) return null;
    const trainingDay = isTrainingDay(p, today);
    const doneToday = data.sessions.filter((s) => s.date === today);
    const plan = planToday(data, today, { minutes });
    const { index, variant } = nextRotation(data);
    const rot = rotationFor(p);
    const anyway = planFor(rot[index], data, today, { rotation: index, variant, minutes });
    const stretch = planFor("recovery", data, today, { rotation: null, minutes: 15 });
    const wk = weekStart(today);
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
    const trained = new Set(data.sessions.map((s) => s.date));
    const planned = weekDays.filter((d) => trainingDays(p).includes(weekday(d))).length;
    const doneWeek = weekDays.filter((d) => trained.has(d)).length;
    const lastWeek = addDays(wk, -7);
    const doneLastWeek = Array.from({ length: 7 }, (_, i) => addDays(lastWeek, i)).filter((d) => trained.has(d)).length;
    const showRecap = !(data.meta.recapsSeen ?? []).includes(lastWeek) && data.sessions.some((s) => s.date >= lastWeek && s.date < wk);
    const benched = Object.entries(data.avoid).filter(([, a]) => a.until <= today);

    // The next few training days and the session each will bring (the rotation moves on completion).
    const coming: { day: string; kind: SessionKind; lead?: string }[] = [];
    let offset = trainingDay && !doneToday.length ? 1 : 0;
    for (let d = 1; d <= 14 && coming.length < 4; d++) {
      const day = addDays(today, d);
      if (!isTrainingDay(p, day)) continue;
      const kind = rot[(index + offset) % rot.length];
      const pl = planFor(kind, data, day, { rotation: null });
      coming.push({ day, kind, lead: pl.main[0]?.exerciseId ?? pl.cooldown[0]?.exerciseId });
      offset++;
    }
    return {
      trainingDay,
      doneToday,
      plan,
      anyway,
      stretch,
      weekDays,
      trained,
      planned,
      doneWeek,
      doneLastWeek,
      coming,
      score: scoresOn(data, today).overall,
      streak: streak(data, today),
      test: testDue(data, today),
      recap: showRecap ? recap(data, lastWeek) : null,
      benched,
    };
  }, [data, today, minutes, p]);

  if (!view) return null;

  function begin(which: "plan" | "anyway" | "stretch") {
    const readiness: Readiness = { sleep, soreness };
    let plan: Plan;
    if (which === "plan") plan = planToday(data, today, { readiness, minutes });
    else if (which === "anyway") {
      const { index, variant } = nextRotation(data);
      const effect = readinessEffect(readiness);
      plan = planFor(effect === "easy" ? "easy" : rotationFor(p)[index], data, today, { rotation: effect === "easy" ? null : index, variant, minutes, light: effect === "light" });
    } else plan = view!.stretch;
    startPlan(plan, which === "stretch" ? undefined : readiness);
    router.push("/workout");
  }

  const effect = readinessEffect({ sleep, soreness });
  const shown = view.trainingDay ? view.plan : view.anyway;
  const done = view.doneToday.length > 0;
  const pct = done ? 1 : active ? active.index / active.steps.length : 0;
  const phaseDone = (phase: "warmup" | "main" | "cooldown") => {
    if (done) return true;
    if (!active) return false;
    const last = active.steps.map((s) => s.phase).lastIndexOf(phase);
    return last >= 0 && active.index > last;
  };
  const checklist = [
    shown.warmup.length ? { phase: "warmup" as const, title: "Warm-up", detail: `${shown.warmup.length} moves` } : null,
    shown.main.length ? { phase: "main" as const, title: KIND_TITLES[shown.kind], detail: shown.circuit ? `${shown.circuit.rounds} rounds` : `${shown.main.length} exercises` } : null,
    shown.cooldown.length ? { phase: "cooldown" as const, title: shown.kind === "recovery" ? "Stretches" : "Cool-down", detail: `${shown.cooldown.length} stretches` } : null,
  ].filter((x) => x !== null);

  return (
    <>
      <NavBar brand={<Logo size={26} />} right={<ProfileButton />} />
      <Page tabs>
        <p className="mt-2 text-callout text-label-2">{greeting(hour)}</p>
        <h1 className="text-large-title">
          {p.name} <span aria-hidden>👋</span>
        </h1>
        <p className="mt-0.5 text-subhead text-label-2">{COPY.homeSubtitle}</p>

        <ol className="mt-5 grid grid-cols-7 gap-1.5" aria-label="This week">
          {view.weekDays.map((d) => {
            const trained = view.trained.has(d);
            const isToday = d === today;
            const planned = trainingDays(p).includes(weekday(d));
            const state = trained ? "trained" : planned ? (d < today ? "missed" : "planned") : "rest";
            return (
              <li
                key={d}
                aria-label={`${formatLong(d)}: ${state}`}
                aria-current={isToday ? "date" : undefined}
                className={cn("flex flex-col items-center gap-0.5 rounded-[16px] py-2.5", isToday ? "bg-primary text-on-primary" : "bg-surface shadow-[0_1px_2px_rgb(16_24_40/0.05)]")}
              >
                <span className={cn("text-caption", isToday ? "text-on-primary" : "text-label-2")}>{formatWeekday(d)}</span>
                <span className="text-[17px] leading-6 font-semibold tabular">{Number(d.slice(8))}</span>
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex size-3.5 items-center justify-center rounded-full",
                    trained ? (isToday ? "bg-on-primary text-primary" : "bg-primary text-on-primary") : planned ? "border-[1.5px] border-current opacity-50" : "",
                  )}
                >
                  {trained ? <Check className="size-2.5" strokeWidth={4} /> : null}
                </span>
              </li>
            );
          })}
        </ol>

        {view.benched.map(([id]) => (
          <Card key={id} tone="soft" className="mt-4">
            <p className="text-headline">Bring back {exercise(id).name}?</p>
            <p className="mt-1 text-subhead text-label-2">It&apos;s been a week since it hurt. Only if it feels fine — you can always swap it out again.</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => actions.setAvoid(id, null)}>
                Bring it back
              </Button>
              <Button size="sm" variant="gray" onClick={() => actions.setAvoid(id, { until: addDays(today, 7), track: exercise(id).track })}>
                Another week
              </Button>
            </div>
          </Card>
        ))}

        <Card tone="hero" className="mt-5">
          <section aria-labelledby="plan-title">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="plan-title" className="text-title-2">
                  {done ? COPY.doneTodayTitle : !view.trainingDay ? COPY.restDayTitle : "Today's plan"}
                </h2>
                <p className="mt-1 text-subhead text-label-2">
                  {done ? COPY.doneTodayBody : !view.trainingDay ? COPY.restDayBody : `${KIND_TITLES[view.plan.kind]} · about ${formatDuration(view.plan.estSeconds)}`}
                </p>
              </div>
              {view.trainingDay || done ? (
                <div className="relative shrink-0">
                  <Rings size={76} stroke={8} rings={[{ value: pct, color: "var(--c-accent)", label: "Today's progress" }]} />
                  <span className="absolute inset-0 flex items-center justify-center text-[16px] font-bold tabular">{Math.round(pct * 100)}%</span>
                </div>
              ) : (
                <Moon className="size-8 shrink-0 text-accent" aria-hidden />
              )}
            </div>

            {done ? (
              <ul className="mt-4 flex flex-col gap-2">
                {view.doneToday.map((s) => (
                  <li key={s.id}>
                    <Link href={`/session?id=${s.id}`} className="flex items-center gap-3 rounded-[16px] bg-raised px-3 py-3 active:opacity-70">
                      <span className="flex size-6 items-center justify-center rounded-full bg-accent text-on-accent" aria-hidden>
                        <Check className="size-4" strokeWidth={3.2} />
                      </span>
                      <span className="flex-1 text-body">{s.kind === "test" ? "Strength check" : KIND_TITLES[s.kind]}</span>
                      <span className="text-subhead text-label-2">{formatDuration((s.endedAt - s.startedAt) / 1000)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : view.trainingDay ? (
              <>
                <ul className="mt-4 flex flex-col gap-3" aria-label="Today's steps">
                  {checklist.map((c) => {
                    const ok = phaseDone(c.phase);
                    return (
                      <li key={c.phase} className="flex items-center gap-3">
                        <span aria-hidden className={cn("flex size-6 items-center justify-center rounded-full", ok ? "bg-accent text-on-accent" : "border-2 border-label-3")}>
                          {ok ? <Check className="size-4" strokeWidth={3.2} /> : null}
                        </span>
                        <span className="flex-1 text-body">
                          {c.title}
                          <span className="sr-only">{ok ? ", done" : ", to do"}</span>
                        </span>
                        <span className="text-subhead text-label-2">{c.detail}</span>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-5">
                  <Segmented
                    label="Time today"
                    value={minutes}
                    onChange={(m) => setMinutes(m)}
                    options={[
                      { value: 15, label: "15 min" },
                      { value: 25, label: "25 min" },
                      { value: 45, label: "45 min" },
                    ]}
                  />
                </div>
                <button type="button" onClick={() => setShowList(!showList)} aria-expanded={showList} className="mt-3 flex w-full items-center justify-center gap-1 py-2 text-subhead font-semibold text-label-2">
                  {showList ? "Hide" : "See"} the exercises <ChevronDown className={cn("size-4 transition-transform", showList && "rotate-180")} aria-hidden />
                </button>
                {showList ? <PlanList plan={view.plan} /> : null}
              </>
            ) : null}

            <div className="mt-4 flex flex-col gap-2">
              {active ? (
                <Button href="/workout" arrow>
                  Resume workout
                </Button>
              ) : done ? (
                <>
                  <Button onClick={() => setCheckIn("stretch")}>
                    Add a 10-minute stretch
                  </Button>
                  {view.trainingDay ? (
                    <Button variant="plain" onClick={() => setCheckIn("anyway")}>
                      Train anyway: {KIND_TITLES[view.anyway.kind]}
                    </Button>
                  ) : null}
                </>
              ) : view.trainingDay ? (
                <Button onClick={() => setCheckIn("plan")} arrow>
                  Start workout
                </Button>
              ) : (
                <>
                  <Button onClick={() => begin("stretch")} arrow>
                    Stretch for 10 minutes
                  </Button>
                  <Button variant="plain" onClick={() => setCheckIn("anyway")}>
                    Train anyway: {KIND_TITLES[view.anyway.kind]}
                  </Button>
                </>
              )}
            </div>
          </section>
        </Card>

        {data.meta.ownerId ? <HealthCard today={today} /> : null}

        {view.streak.days >= 2 ? (
          <Link href="/progress" className="mt-5 block active:opacity-90">
            <Card tone="banner" className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20" aria-hidden>
                <Flame className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-title-3">{view.streak.days}-day streak!</span>
                <span className="block text-subhead text-white/85">Keep it going, nice work.</span>
              </span>
              <ChevronRight className="size-6 shrink-0" aria-hidden />
            </Card>
          </Link>
        ) : null}

        <section className="mt-7" aria-labelledby="progress-title">
          <div className="flex items-end justify-between px-1 pb-2.5">
            <h2 id="progress-title" className="text-title-3">
              Your progress
            </h2>
            <SeeAll href="/progress" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Tile label="Workouts" value={view.doneWeek} icon={BarChart3}>
              {view.doneWeek - view.doneLastWeek > 0 ? `↑ ${view.doneWeek - view.doneLastWeek} vs last week` : `of ${view.planned} this week`}
            </Tile>
            <Tile label="Streak" value={view.streak.days} icon={Flame}>
              {view.streak.days === 1 ? "day" : "days"}
              {view.streak.skipUsedThisWeek ? " · skip used" : ""}
            </Tile>
            <Tile label="Strength" value={view.score === null ? "–" : Math.round(view.score)} icon={Trophy}>
              {view.score === null ? "no score yet" : scoreLabel(view.score).toLowerCase()}
            </Tile>
          </div>
        </section>

        {view.coming.length ? (
          <section className="mt-7" aria-labelledby="coming-title">
            <h2 id="coming-title" className="px-1 pb-2.5 text-title-3">
              Coming up
            </h2>
            <ul className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {view.coming.map((c, i) => (
                <li key={c.day} className="w-[42%] shrink-0 snap-start">
                  <Card tone={i % 2 === 0 ? "soft" : "plain"} className="relative h-[150px] overflow-hidden p-4">
                    <p className="text-headline">{KIND_TITLES[c.kind]}</p>
                    <p className="text-subhead text-label-2">{relativeDay(c.day, today)}</p>
                    {c.lead ? (
                      <span className="absolute right-2 bottom-1 w-[72%]">
                        <Figure id={c.lead} playing={false} halo={i % 2 === 0 ? "var(--c-accent-soft)" : "var(--c-surface)"} label={exercise(c.lead).name} />
                      </span>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {view.test.due && view.test.last ? (
          <Card tone="soft" className="mt-5 flex items-start gap-3">
            <RotateCcw className="mt-0.5 size-6 shrink-0 text-accent-ink" aria-hidden />
            <div className="flex-1">
              <p className="text-headline">Strength check due</p>
              <p className="mt-0.5 text-subhead text-label-2">Six weeks since the last one. Ten minutes to see how far you&apos;ve come and re-set your levels.</p>
              <Button
                className="mt-3"
                size="sm"
                arrow
                onClick={() => {
                  startTest();
                  router.push("/workout");
                }}
              >
                Start strength check
              </Button>
            </div>
          </Card>
        ) : null}

        {view.recap ? (
          <Card className="mt-5">
            <CardHeader
              title="Last week"
              action={
                <button type="button" className="text-subhead font-semibold text-accent-ink" onClick={() => actions.setMeta({ recapsSeen: [...(data.meta.recapsSeen ?? []), view.recap!.weekStart].slice(-12) })}>
                  Done
                </button>
              }
            />
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-title-2">
                  {view.recap.sessions}
                  <span className="text-subhead text-label-2">/{view.recap.planned}</span>
                </p>
                <p className="text-footnote text-label-2">sessions</p>
              </div>
              <div>
                <p className="text-title-2">{view.recap.sets}</p>
                <p className="text-footnote text-label-2">sets</p>
              </div>
              <div>
                <p className="text-title-2">{view.recap.minutes}</p>
                <p className="text-footnote text-label-2">minutes</p>
              </div>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5 text-subhead">
              {view.recap.scoreChange !== null && Math.round(view.recap.scoreChange) !== 0 ? (
                <li className="flex items-center gap-2">
                  <Trophy className="size-4 text-accent-ink" aria-hidden />
                  Strength score {view.recap.scoreChange > 0 ? "up" : "down"} {Math.abs(Math.round(view.recap.scoreChange))} to {Math.round(view.recap.overall!)}
                </li>
              ) : null}
              {view.recap.neglected ? (
                <li className="flex items-center gap-2">
                  <Sparkles className="size-4 text-accent-ink" aria-hidden />
                  Least worked: {MUSCLE_NAMES[view.recap.neglected].toLowerCase()} — the plan rotates it in.
                </li>
              ) : null}
            </ul>
          </Card>
        ) : null}
      </Page>

      <Sheet open={checkIn !== null} onClose={() => setCheckIn(null)} title="How are you today?">
        <div className="flex flex-col gap-5">
          {checkIn !== "stretch" ? (
            <>
              <div>
                <p className="pb-2 text-subhead font-semibold">Last night&apos;s sleep</p>
                <Segmented label="Sleep" value={sleep} onChange={setSleep} options={SLEEP.map((l, i) => ({ value: (i + 1) as 1 | 2 | 3, label: l }))} />
              </div>
              <div>
                <p className="pb-2 text-subhead font-semibold">Soreness</p>
                <Segmented label="Soreness" value={soreness} onChange={setSoreness} options={SORENESS.map((l, i) => ({ value: (i + 1) as 1 | 2 | 3, label: l }))} />
              </div>
              {effect !== "normal" ? <p className="rounded-[16px] bg-accent-soft px-4 py-3 text-subhead">{effect === "light" ? COPY.lightNote : COPY.easySwapNote}</p> : null}
            </>
          ) : (
            <p className="text-subhead text-label-2">A gentle stretch — no check-in needed.</p>
          )}
          <Button onClick={() => checkIn && begin(checkIn)} arrow>
            Let&apos;s go
          </Button>
        </div>
      </Sheet>
    </>
  );
}

function Tile({ label, value, icon, children }: { label: string; value: React.ReactNode; icon: typeof Flame; children: React.ReactNode }) {
  return (
    <Card className="p-3">
      <IconTile icon={icon} />
      <p className="mt-2 text-footnote text-label-2">{label}</p>
      <p className="text-[24px] leading-8 font-bold tracking-[-0.02em]">{value}</p>
      <p className="text-caption text-label-2">{children}</p>
    </Card>
  );
}
