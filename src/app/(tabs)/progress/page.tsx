"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Info, Scale, TrendingUp } from "lucide-react";
import { useToday } from "@/components/app/gate";
import { NavBar, Page } from "@/components/ui/nav";
import { ProfileButton } from "@/components/app/profile-button";
import { Card, CardHeader, EmptyState } from "@/components/ui/list";
import { Button, Segmented, Stepper } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { BodyMap, type BodyMode } from "@/components/body/body-map";
import { BarList, Calendar, ColumnChart, LineChart, Stat, type DayCell } from "@/components/charts/charts";
import { TRACKS, TRACK_NAMES, exercise } from "@/lib/exercises/catalog";
import { PATTERNS, PATTERN_NAMES, scoreHistory, scoreLabel, scoresOn } from "@/lib/engine/scores";
import { muscleLoad, streak, weeklyCounts } from "@/lib/engine/insights";
import { deriveStates } from "@/lib/engine/progression";
import { trainingDays } from "@/lib/engine/plan";
import { addDays, formatDayMonth, formatLong, weekStart, weekday, weekdayNames } from "@/lib/dates";
import { actions, useStore } from "@/lib/store/store";

const WEEKS = 12;

export default function ProgressPage() {
  const { data } = useStore();
  const today = useToday();
  const p = data.profile!;
  const [mode, setMode] = useState<BodyMode>("strength");
  const [explain, setExplain] = useState(false);
  const [weighing, setWeighing] = useState(false);
  const [weight, setWeight] = useState(p.weightKg);

  const v = useMemo(() => {
    if (!today) return null;
    const scores = scoresOn(data, today);
    const history = scoreHistory(data, today, WEEKS);
    const monthAgo = scoresOn(data, addDays(today, -28));
    const counts = weeklyCounts(data, today, WEEKS);
    const plannedPerWeek = trainingDays(p).length;
    const trained = new Set(data.sessions.map((s) => s.date));
    const start = addDays(weekStart(today), -7 * 15);
    const calendar: DayCell[][] = Array.from({ length: 16 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const day = addDays(start, w * 7 + d);
        const scheduled = trainingDays(p).includes(weekday(day)) && day >= new Date(p.createdAt).toISOString().slice(0, 10);
        const t = trained.has(day);
        return { day, trained: t, scheduled, future: day > today, today: day === today, label: `${formatLong(day)}: ${t ? "trained" : scheduled ? "missed" : "rest"}` };
      }),
    );
    return { scores, history, monthAgo, counts, plannedPerWeek, calendar, load: muscleLoad(data, today), streak: streak(data, today), states: deriveStates(data) };
  }, [data, today, p]);

  if (!v) return null;
  const hasScores = v.scores.overall !== null;
  const dayNames = (() => {
    const n = weekdayNames("narrow");
    return [n[1], n[2], n[3], n[4], n[5], n[6], n[0]];
  })();

  return (
    <>
      <NavBar title="Progress" right={<ProfileButton />} />
      <Page tabs>
        {!data.sessions.length ? (
          <EmptyState icon={TrendingUp} title="Your progress starts here" body="Do the strength check or your first workout, and scores, charts and your body map fill in." action={<Button href="/today" arrow>Go to Today</Button>} />
        ) : (
          <>
            <Card tone="hero">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-subhead font-semibold text-label-2">Strength score</p>
                  {hasScores ? (
                    <>
                      <p className="mt-1 text-[64px] leading-none font-bold tracking-[-0.03em]">{Math.round(v.scores.overall!)}</p>
                      <p className="mt-1 text-subhead text-label-2">
                        {scoreLabel(v.scores.overall!)}
                        {v.monthAgo.overall !== null && Math.round(v.scores.overall! - v.monthAgo.overall) !== 0 ? (
                          <span className={v.scores.overall! > v.monthAgo.overall ? "text-success-ink" : "text-danger-ink"}>
                            {" "}
                            · {v.scores.overall! > v.monthAgo.overall ? "▲" : "▼"} {Math.abs(Math.round(v.scores.overall! - v.monthAgo.overall))} in 4 weeks
                          </span>
                        ) : null}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-subhead text-label-2">Do a strength workout and your score appears.</p>
                  )}
                </div>
                <button type="button" onClick={() => setExplain(true)} className="flex size-10 items-center justify-center rounded-full bg-raised text-label" aria-label="How the score works">
                  <Info className="size-5" aria-hidden />
                </button>
              </div>
              {hasScores ? (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(["upper", "lower", "core"] as const).map((r) => (
                    <div key={r} className="rounded-[16px] bg-raised p-3">
                      <p className="text-footnote text-label-2">{r === "upper" ? "Upper" : r === "lower" ? "Lower" : "Core"}</p>
                      <p className="text-title-2">{v.scores.regions[r] === undefined ? "–" : Math.round(v.scores.regions[r]!)}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </Card>

            <Card tone="hero" className="mt-4">
              <CardHeader title="Body map" subtitle={mode === "strength" ? "Strength score by muscle" : "Hard sets in the last 7 days"} />
              <div className="mb-3">
                <Segmented label="Body map shows" value={mode} onChange={setMode} options={[{ value: "strength", label: "Strength" }, { value: "load", label: "This week" }]} />
              </div>
              <BodyMap mode={mode} values={mode === "strength" ? v.scores.muscles : v.load} />
            </Card>

            {v.history.filter((h) => h.overall !== null).length >= 2 ? (
              <Card tone="hero" className="mt-4">
                <CardHeader title="Score over time" subtitle={`Last ${WEEKS} weeks, one chart per region`} />
                <div className="flex flex-col gap-4">
                  {(["upper", "lower", "core"] as const).map((r) => (
                    <div key={r}>
                      <p className="text-subhead font-semibold">{r === "upper" ? "Upper body" : r === "lower" ? "Lower body" : "Core"}</p>
                      <LineChart
                        height={110}
                        caption={`${r} strength score, weekly`}
                        labels={v.history.map((h) => formatDayMonth(h.day))}
                        series={[{ name: r === "upper" ? "Upper" : r === "lower" ? "Lower" : "Core", color: "var(--c-accent)", values: v.history.map((h) => h.regions[r] ?? null) }]}
                      />
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}

            {hasScores ? (
              <Card className="mt-4">
                <CardHeader title="By movement" subtitle="Best effort in the last 6 weeks" />
                <BarList rows={PATTERNS.map((pt) => ({ label: PATTERN_NAMES[pt], value: v.scores.patterns[pt] ?? null }))} />
              </Card>
            ) : null}

            <Card className="mt-4">
              <CardHeader title="Consistency" subtitle={`${v.streak.days}-day streak${v.streak.skipUsedThisWeek ? " · this week's skip used" : ""}`} />
              <Calendar weeks={v.calendar} dayNames={dayNames} />
            </Card>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat label="This week" value={v.counts[v.counts.length - 1].sessions} unit={`of ${v.plannedPerWeek}`} />
              <Stat label="Sets this week" value={v.counts[v.counts.length - 1].volume} delta={v.counts[v.counts.length - 1].volume - v.counts[v.counts.length - 2].volume} />
            </div>

            <Card tone="hero" className="mt-4">
              <CardHeader title="Workouts per week" subtitle={`The line is your plan: ${v.plannedPerWeek} a week`} />
              <ColumnChart caption="Workouts per week" unit="workouts" labels={v.counts.map((c) => formatDayMonth(c.start))} values={v.counts.map((c) => c.sessions)} target={v.plannedPerWeek} />
            </Card>

            <Card tone="hero" className="mt-4">
              <CardHeader title="Strength sets per week" />
              <ColumnChart caption="Strength sets per week" unit="sets" labels={v.counts.map((c) => formatDayMonth(c.start))} values={v.counts.map((c) => c.volume)} />
            </Card>

            <section className="mt-6">
              <h2 className="px-1 pb-2.5 text-title-3">Your levels</h2>
              <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
                {TRACKS.filter((t) => v.states[t] && (p.goal === "muscle" || (t !== "biceps" && t !== "triceps"))).map((t) => {
                  const st = v.states[t]!;
                  const e = exercise(st.exerciseId);
                  return (
                    <li key={t} className="border-b border-separator/60 last:border-0">
                      <Link href={`/exercise?id=${st.exerciseId}`} className="flex min-h-11 items-center gap-3 px-4 py-2 active:bg-fill">
                        <span className="min-w-0 flex-1">
                          <span className="block text-footnote text-label-2">{TRACK_NAMES[t]}</span>
                          <span className="block truncate text-body">{e.name}</span>
                        </span>
                        <span className="text-subhead text-label-2 tabular">
                          {st.target}
                          {e.measure === "hold" ? " s" : e.perSide ? "/side" : " reps"}
                          {st.kg ? ` · ${st.kg} kg` : ""}
                        </span>
                        <ChevronRight className="size-5 text-label-3" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            <Card tone="hero" className="mt-6">
              <CardHeader
                title="Body weight"
                subtitle={`${p.weightKg} kg`}
                action={
                  <Button size="sm" onClick={() => setWeighing(true)}>
                    <Scale className="size-4" aria-hidden /> Log
                  </Button>
                }
              />
              {data.weights.length >= 2 ? (
                <LineChart
                  caption="Body weight"
                  yMax={Math.ceil(Math.max(...data.weights.map((w) => w.kg)) + 2)}
                  yMin={Math.floor(Math.min(...data.weights.map((w) => w.kg)) - 2)}
                  format={(x) => `${Math.round(x)}`}
                  labels={data.weights.slice(-16).map((w) => formatDayMonth(w.date))}
                  series={[{ name: "Weight", color: "var(--c-accent)", values: data.weights.slice(-16).map((w) => w.kg) }]}
                />
              ) : (
                <p className="text-subhead text-label-2">Log your weight now and then — it keeps strength scores fair as you change.</p>
              )}
            </Card>
          </>
        )}
      </Page>

      <Sheet open={weighing} onClose={() => setWeighing(false)} title="Log body weight">
        <div className="flex justify-center py-4">
          <Stepper label="Body weight" value={weight} onChange={setWeight} min={30} max={200} step={0.5} unit="kg" size="lg" />
        </div>
        <Button
          onClick={() => {
            actions.setWeight({ date: today, kg: weight });
            setWeighing(false);
          }}
        >
          Save
        </Button>
      </Sheet>

      <Sheet open={explain} onClose={() => setExplain(false)} title="How the score works">
        <div className="flex flex-col gap-3 text-subhead text-label-2">
          <p>
            <span className="font-semibold text-label">Each set becomes an estimated one-rep max.</span> The load is the share of your body weight the exercise moves (a push-up is about 64%) plus any dumbbells. The reps are what you did plus what you had left: &ldquo;just right&rdquo; means about two more.
          </p>
          <p>
            <span className="font-semibold text-label">That max, divided by your body weight, is compared with strength standards</span> for the matching gym lift — bench press for push-ups, squat for squats — on a 0–100 scale: 20 is a beginner, 40 novice, 60 intermediate, 80 advanced, 100 elite.
          </p>
          <p>Core uses how long you can hold a plank-equivalent; calves use the single-leg heel-raise test. Each muscle blends the movements that train it. Your best set in the last six weeks counts.</p>
          <p className="text-footnote">
            Methods: Wathan 1994 one-rep-max equation (most accurate in LeSuer et al. 1997); reps-in-reserve from Zourdos et al. 2016; push-up loads from Ebben et al. 2011; heel-raise norms from Hébert-Losier et al. 2009. Body-weight loads for other moves are estimates — treat the score as a guide to your own trend, not a lab test.
          </p>
        </div>
      </Sheet>
    </>
  );
}
