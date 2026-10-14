"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, Bandage, ChevronDown, Pause, Play, Plus, SkipForward, Trophy, X } from "lucide-react";
import { Gate } from "@/components/app/gate";
import { Figure } from "@/components/figure/figure";
import { Button, Segmented, Stepper } from "@/components/ui/controls";
import { ConfirmSheet, Sheet } from "@/components/ui/sheet";
import { Blobs } from "@/components/ui/blobs";
import { Tag } from "@/components/ui/list";
import { Rings } from "@/components/ui/ring";
import { COPY, FEELS } from "@/lib/copy";
import { exercise, JOINT_NAMES } from "@/lib/exercises/catalog";
import { KIND_TITLES } from "@/lib/engine/plan";
import { recordsFor, type Record_ } from "@/lib/engine/insights";
import { deriveStates } from "@/lib/engine/progression";
import { tempoScale } from "@/lib/engine/rx";
import { addDays, formatClockSeconds, formatDuration } from "@/lib/dates";
import { actions, getData, useStore } from "@/lib/store/store";
import type { Feel, SessionLog, SetLog } from "@/lib/store/types";
import { applySwap, finish, swapFor, type Active, type Step } from "@/lib/workout/active";
import { beep, keepAwake, say, setVoice, unlock } from "@/lib/workout/coach";
import { backupIfDue } from "@/lib/sync/client";
import { MOTIONS } from "@/lib/figures/motions";
import { cn } from "@/lib/cn";

export default function WorkoutPage() {
  return (
    <Gate>
      <Suspense>
        <Player />
      </Suspense>
    </Gate>
  );
}

function Player() {
  const { active } = useStore();
  const router = useRouter();
  const [done, setDone] = useState<{ session: SessionLog; records: Record_[] } | null>(null);

  useEffect(() => {
    if (!active && !done) router.replace("/today");
  }, [active, done, router]);

  if (done) return <Summary session={done.session} records={done.records} />;
  if (!active) return null;
  return <Run key={active.id} a={active} onDone={setDone} />;
}

type Mode = "start" | "prep" | "work" | "feedback" | "rest";

const isTimed = (s: Step) => s.seconds !== undefined || s.circuit || s.phase === "warmup" || s.phase === "cooldown";
const isStopwatch = (s: Step) => s.testOf === "plank" || s.testOf === "hang";
const needsFeedback = (s: Step) => s.phase === "test" || (s.phase === "main" && !s.circuit);
const alternating = (id: string) => (MOTIONS[id]?.count?.length ?? 1) > 1;

function amountText(s: Step) {
  const ex = exercise(s.exerciseId);
  if (s.testOf) return s.testOf === "plank" || s.testOf === "hang" ? "Hold as long as you can" : "As many as you can";
  if (s.seconds) return `${s.seconds} seconds${ex.perSide && !s.circuit && s.phase === "main" ? " each side" : ""}`;
  return `${s.reps} ${ex.perSide ? "each side" : "reps"}${s.kg ? ` · ${s.kg} kg` : ""}`;
}

function phaseText(s: Step, a: Active) {
  if (s.phase === "warmup" || s.phase === "cooldown") {
    const list = a.steps.filter((x) => x.phase === s.phase);
    const i = list.indexOf(s) + 1;
    return `${s.phase === "warmup" ? "Warm-up" : a.kind === "recovery" ? "Stretch" : "Cool-down"} · ${i} of ${list.length}`;
  }
  if (s.phase === "test") return "Strength check";
  if (s.circuit) return `Round ${s.round} of ${s.sets}`;
  return `Set ${s.set} of ${s.sets}`;
}

function Run({ a, onDone }: { a: Active; onDone: (d: { session: SessionLog; records: Record_[] }) => void }) {
  const { data } = useStore();
  const p = data.profile!;
  const step = a.steps[a.index];
  const ex = exercise(step.exerciseId);
  const prev = a.index > 0 ? a.steps[a.index - 1] : null;
  const nextStep = a.steps[a.index + 1] as Step | undefined;

  const [mode, setMode] = useState<Mode>("start");
  const [clock, setClock] = useState(0);
  const [reps, setReps] = useState(0);
  const [paused, setPaused] = useState(false);
  const [value, setValue] = useState(0);
  const [kg, setKg] = useState<number | undefined>(undefined);
  const [sheet, setSheet] = useState<null | "end" | "hurts">(null);
  const [cues, setCues] = useState(false);
  const deadline = useRef(0);
  const stopwatchFrom = useRef(0);
  const pausedAt = useRef(0);

  useEffect(() => setVoice(p.voice), [p.voice]);
  useEffect(() => () => void keepAwake(false), []);
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && mode !== "start" && void keepAwake(true);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [mode]);

  const save = useCallback((next: Active) => actions.setActive(next), []);

  // ---------------------------------------------------------------- transitions

  const complete = useCallback(
    (current: Active) => {
      const session = finish(current, Date.now());
      void keepAwake(false);
      const hasWork = session.entries.length > 0 || current.kind === "recovery" || current.steps.every((s) => s.phase !== "main" && s.phase !== "test");
      if (!hasWork) {
        onDone({ session: { ...session, entries: [] }, records: [] });
        actions.setActive(null);
        return;
      }
      actions.saveSession(session);
      const records = recordsFor(getData(), session);
      // Show the summary before clearing the workout, so the page never sees "nothing to run".
      onDone({ session, records });
      actions.setActive(null);
      say(current.kind === "test" ? "Strength check complete." : "Workout complete. Nice work.");
      void backupIfDue(true);
    },
    [onDone],
  );

  const startTimer = (seconds: number) => {
    deadline.current = performance.now() + seconds * 1000;
    setClock(seconds);
  };

  const enterPrep = useCallback(
    (s: Step, from: Step | null) => {
      const e = exercise(s.exerciseId);
      const fresh = !from || from.exerciseId !== s.exerciseId || from.phase !== s.phase;
      if (s.phase === "test") {
        setMode("prep");
        setClock(0);
        say(`${e.name}. ${amountText(s)}. Tap start when you're ready.`);
        return;
      }
      const secs = s.phase === "main" && !s.circuit ? (fresh ? 8 : 4) : 4;
      setMode("prep");
      startTimer(secs);
      say(fresh ? `${s.phase === "warmup" && !from ? "Warm-up. " : ""}${e.name}. ${amountText(s)}.` : s.circuit ? e.name : `Set ${s.set}.`);
    },
    [],
  );

  const enterWork = useCallback((s: Step) => {
    beep(true, 220);
    setReps(0);
    setMode("work");
    if (isStopwatch(s)) {
      stopwatchFrom.current = performance.now();
      setClock(0);
      say("Go. Hold it.");
    } else if (isTimed(s) && s.seconds) {
      startTimer(s.seconds);
      say("Go.");
    }
  }, []);

  const advance = useCallback(
    (current: Active) => {
      const i = current.index + 1;
      if (i >= current.steps.length) return complete(current);
      const next = { ...current, index: i };
      save(next);
      enterPrep(next.steps[i], current.steps[current.index]);
    },
    [complete, enterPrep, save],
  );

  const afterWork = useCallback(
    (current: Active) => {
      const s = current.steps[current.index];
      if (s.restS > 0 && current.index < current.steps.length - 1) {
        setMode("rest");
        startTimer(s.restS);
        const n = current.steps[current.index + 1];
        say(`Rest ${s.restS} seconds. Next, ${exercise(n.exerciseId).name}.`);
      } else advance(current);
    },
    [advance],
  );

  const enterFeedback = useCallback(
    (s: Step, measured?: number) => {
      setMode("feedback");
      setKg(s.kg);
      setValue(measured ?? s.reps ?? s.seconds ?? 10);
      if (s.phase === "test") say("How many did you get?");
      else say("How did that feel?");
    },
    [],
  );

  const logAndContinue = useCallback(
    (feel: Feel) => {
      const s = a.steps[a.index];
      const e = exercise(s.exerciseId);
      const log: SetLog = e.measure === "hold" ? { seconds: Math.max(0, Math.round(value)), feel } : { reps: Math.max(0, Math.round(value)), feel };
      if (kg !== undefined) log.kg = kg;
      let next: Active = { ...a, logs: { ...a.logs, [a.index]: log } };
      // No pull-ups yet: measure the dead hang instead, so the plan can start the right rung.
      if (s.testOf === "pull" && value === 0) {
        const hang: Step = { phase: "test", exerciseId: "dead-hang", set: 1, sets: 1, restS: 0, testOf: "hang" };
        const steps = [...next.steps];
        steps[a.index] = { ...s, restS: 60 };
        steps.splice(a.index + 1, 0, hang);
        next = { ...next, steps };
      }
      // Moving on from a "Couldn't finish": the next set keeps the target; progression handles it.
      save(next);
      afterWork(next);
    },
    [a, value, kg, save, afterWork],
  );

  const autoLog = useCallback(
    (current: Active) => {
      const s = current.steps[current.index];
      const next: Active = { ...current, logs: { ...current.logs, [current.index]: { seconds: s.seconds, feel: "right" } } };
      save(next);
      afterWork(next);
    },
    [save, afterWork],
  );

  // ---------------------------------------------------------------- clock

  const aRef = useRef(a);
  useEffect(() => {
    aRef.current = a;
  }, [a]);

  useEffect(() => {
    if (paused || mode === "start" || mode === "feedback") return;
    const s = aRef.current.steps[aRef.current.index];
    if (mode === "prep" && s.phase === "test") return;
    if (mode === "work" && !isTimed(s) && !isStopwatch(s)) return;
    let lastWhole = -1;
    const id = window.setInterval(() => {
      if (mode === "work" && isStopwatch(s)) {
        setClock((performance.now() - stopwatchFrom.current) / 1000);
        return;
      }
      const left = Math.max(0, (deadline.current - performance.now()) / 1000);
      setClock(left);
      const whole = Math.ceil(left);
      if (whole !== lastWhole) {
        lastWhole = whole;
        if (whole <= 3 && whole > 0) beep(false);
        if (mode === "work" && exercise(s.exerciseId).perSide && s.seconds && s.phase !== "warmup" && whole === Math.ceil(s.seconds / 2)) say("Switch sides.");
        if (mode === "work" && s.seconds && s.seconds >= 30 && whole === 10) say("Ten seconds.", { queue: true });
      }
      if (left <= 0) {
        window.clearInterval(id);
        const current = aRef.current;
        if (mode === "prep") enterWork(s);
        else if (mode === "rest") advance(current);
        else if (mode === "work") {
          if (needsFeedback(s)) enterFeedback(s, s.seconds);
          else autoLog(current);
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [mode, paused, a.index, enterWork, advance, enterFeedback, autoLog]);

  function togglePause() {
    if (!paused) {
      pausedAt.current = performance.now();
      window.speechSynthesis?.cancel();
    } else {
      const gap = performance.now() - pausedAt.current;
      deadline.current += gap;
      stopwatchFrom.current += gap;
    }
    setPaused(!paused);
  }

  function begin() {
    unlock();
    void keepAwake(true);
    enterPrep(step, a.index > 0 ? prev : null);
  }

  function skipPhase(phase: "warmup" | "cooldown") {
    const to = a.steps.findIndex((s, i) => i > a.index && s.phase !== phase);
    const next: Active = { ...a, skipped: [...a.skipped, phase] };
    if (to === -1) return complete(next);
    const moved = { ...next, index: to };
    save(moved);
    enterPrep(moved.steps[to], null);
  }

  function hurts() {
    const today = a.date;
    const alt = swapFor(step.exerciseId, p, data, today);
    actions.setAvoid(step.exerciseId, { until: addDays(today, 7), track: ex.track });
    const next = applySwap(a, step.exerciseId, alt, p);
    setSheet(null);
    save(next);
    if (alt) enterPrep(next.steps[next.index], null);
    else {
      say("Skipping this one.");
      advance(next);
    }
  }

  // Rep counting from the figure: each completed figure rep is one of yours.
  const target = step.reps ?? 0;
  const sides = ex.perSide && step.reps !== undefined;
  const alt = alternating(step.exerciseId);
  const totalTarget = sides ? target * 2 : target;
  const shownReps = sides ? (alt ? Math.floor(reps / 2) : reps < target ? reps : reps - target) : reps;
  const side = sides && !alt ? (reps < target ? 1 : 2) : null;
  const onRep = (count: number) => {
      if (mode !== "work" || paused || step.testOf) return;
      setReps(count);
      const shown = sides ? (alt ? (count % 2 === 0 ? count / 2 : null) : count <= target ? count : count - target) : count;
      if (sides && !alt && count === target) return say("Switch sides.");
      if (count === totalTarget) return say(`${shown}. That's the set. Tap done.`);
      if (shown !== null && count < totalTarget) say(String(shown));
  };

  const progress = (a.index + (mode === "rest" || mode === "feedback" ? 1 : 0)) / a.steps.length;
  const showHurts = step.phase === "main" && !step.circuit && mode !== "rest";
  const speed = tempoScale(p.goal) * (step.circuit ? 0.85 : 1);

  // ---------------------------------------------------------------- render

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col bg-canvas px-4">
      <header className="flex h-12 items-center gap-3">
        <button type="button" onClick={() => setSheet("end")} aria-label="End workout" className="flex size-10 items-center justify-center rounded-full bg-fill text-label">
          <X className="size-5" strokeWidth={2.6} aria-hidden />
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Workout progress">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
        {showHurts ? (
          <button type="button" onClick={() => setSheet("hurts")} className="flex h-10 items-center gap-1.5 rounded-full bg-danger-soft px-3.5 text-subhead font-semibold text-danger-ink">
            <Bandage className="size-4" aria-hidden /> This hurts
          </button>
        ) : (
          <span className="w-9" />
        )}
      </header>

      {mode === "rest" && nextStep ? (
        <RestView seconds={clock} total={step.restS} next={nextStep} a={a} paused={paused} onAdd={() => (deadline.current += 15000)} onSkip={() => advance(a)} onPause={togglePause} />
      ) : mode === "feedback" ? (
        <FeedbackView step={step} value={value} setValue={setValue} kg={kg} setKg={setKg} dumbbells={p.dumbbells} onFeel={logAndContinue} />
      ) : (
        <main className="flex flex-1 flex-col">
          <div className="mt-3">
            <Tag tone={step.phase === "main" || step.phase === "test" ? "blue" : "soft"}>{phaseText(step, a)}</Tag>
          </div>
          <h1 className="mt-2 text-title-1">{ex.name}</h1>
          <p className="text-callout text-label-2 tabular">
            {amountText(step)}
            {side ? ` · side ${side}` : ""}
          </p>

          <div className="relative mt-4 overflow-hidden rounded-[var(--radius-card)] bg-surface p-3">
            <Blobs />
            <div className="relative">
              <Figure id={step.exerciseId} playing={mode === "work" && !paused} speed={speed} onRep={onRep} halo="var(--c-surface)" label={`${ex.name} demonstration`} />
            </div>
            {mode === "prep" && step.phase !== "test" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[var(--radius-card)] bg-surface/80 backdrop-blur-[3px]">
                <p className="text-subhead font-semibold text-label-2">Get ready</p>
                <p className="text-[80px] leading-none font-bold tracking-[-0.03em] text-accent-ink tabular" aria-live="polite">
                  {Math.ceil(clock)}
                </p>
              </div>
            ) : null}
            {ex.uses || (ex.hands && p.problemAreas.includes("wrists")) ? (
              <p className="relative mt-2 text-center text-footnote text-label">
                {ex.uses ? `Uses a ${ex.uses === "door" ? "sturdy door frame" : ex.uses}` : ""}
                {ex.uses && ex.hands && p.problemAreas.includes("wrists") ? " · " : ""}
                {ex.hands && p.problemAreas.includes("wrists") ? `${JOINT_NAMES.wrists}: make fists or use push-up handles` : ""}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex min-h-[92px] flex-col items-center justify-center" aria-live="polite">
            {mode === "work" && (isTimed(step) || isStopwatch(step)) ? (
              <p className="text-[72px] leading-none font-bold tracking-[-0.03em] tabular">{formatClockSeconds(clock)}</p>
            ) : mode === "work" && !step.testOf ? (
              <p className="text-[72px] leading-none font-bold tracking-[-0.03em] tabular">
                {shownReps}
                <span className="text-title-2 text-label-2">/{target}</span>
              </p>
            ) : mode === "work" ? (
              <p className="text-center text-title-3">Go — as many as you can with good form.</p>
            ) : null}
            {mode === "work" && !step.testOf && !isTimed(step) ? <p className="mt-1 text-footnote text-label-2">Move with the figure</p> : null}
          </div>

          {step.testOf === "push" && mode === "prep" ? (
            <div className="mb-3">
              <p className="pb-1.5 text-subhead font-semibold">Which push-up?</p>
              <Segmented
                label="Push-up variation"
                value={step.exerciseId}
                onChange={(id) => save({ ...a, steps: a.steps.map((s, i) => (i === a.index ? { ...s, exerciseId: id } : s)) })}
                options={[
                  { value: "pushup", label: "Full" },
                  { value: "knee-pushup", label: "On knees" },
                  { value: "incline-pushup", label: "On a chair" },
                ]}
              />
              <p className="pt-1.5 text-footnote text-label-2">Pick the hardest one you can do at least a few of.</p>
            </div>
          ) : null}

          <div className="mt-auto flex flex-col gap-2 pb-4">
            {mode === "start" ? (
              <>
                {a.index === 0 && a.steps[0].phase === "warmup" ? (
                  <p className="mb-1 text-center text-subhead text-label-2">{KIND_TITLES[a.kind]} · warm-up first</p>
                ) : null}
                <Button onClick={begin}>
                  <Play className="size-5 fill-current" aria-hidden /> {a.index === 0 ? "Start" : "Resume"}
                </Button>
              </>
            ) : mode === "prep" && step.phase === "test" ? (
              <Button onClick={() => enterWork(step)}>
                <Play className="size-5 fill-current" aria-hidden /> Start
              </Button>
            ) : mode === "work" && isStopwatch(step) ? (
              <Button onClick={() => enterFeedback(step, Math.round(clock))}>Stop</Button>
            ) : mode === "work" && !isTimed(step) ? (
              <Button variant={reps >= totalTarget || step.testOf ? "filled" : "contrast"} onClick={() => enterFeedback(step, step.testOf ? undefined : target)} arrow>
                Done
              </Button>
            ) : null}
            {mode !== "start" && !(mode === "prep" && step.phase === "test") ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="gray" size="md" className="flex-auto" onClick={togglePause}>
                  {paused ? <Play className="size-5" aria-hidden /> : <Pause className="size-5" aria-hidden />} {paused ? "Resume" : "Pause"}
                </Button>
                {step.phase === "warmup" || step.phase === "cooldown" ? (
                  <Button variant="gray" size="md" className="flex-auto" onClick={() => skipPhase(step.phase as "warmup" | "cooldown")}>
                    <SkipForward className="size-5" aria-hidden /> Skip {step.phase === "warmup" ? "warm-up" : "rest of it"}
                  </Button>
                ) : mode === "prep" ? (
                  <Button variant="gray" size="md" className="flex-auto" onClick={() => enterWork(step)}>
                    <SkipForward className="size-5" aria-hidden /> Go now
                  </Button>
                ) : null}
              </div>
            ) : null}
            <button type="button" onClick={() => setCues(!cues)} aria-expanded={cues} className="mt-1 flex items-center justify-center gap-1 py-2 text-subhead font-semibold text-accent-ink">
              How to do it <ChevronDown className={cn("size-4 transition-transform", cues && "rotate-180")} aria-hidden />
            </button>
            {cues ? (
              <ol className="list-decimal rounded-[var(--radius-cell)] bg-surface py-3 pr-4 pl-9 text-subhead">
                {ex.cues.map((c) => (
                  <li key={c} className="py-0.5">
                    {c}
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        </main>
      )}

      <Sheet open={sheet === "end"} onClose={() => setSheet(null)} title="End workout?">
        <p className="text-subhead text-label-2">Sets you&apos;ve finished are saved and count toward your progress. Or keep going — you&apos;re {Math.round(progress * 100)}% through.</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button onClick={() => setSheet(null)}>Keep going</Button>
          <Button variant="gray" onClick={() => complete(a)}>
            Save and finish
          </Button>
          <Button
            variant="plain"
            className="text-danger"
            onClick={() => {
              void keepAwake(false);
              actions.setActive(null);
            }}
          >
            Discard this workout
          </Button>
        </div>
      </Sheet>

      <ConfirmSheet
        open={sheet === "hurts"}
        onClose={() => setSheet(null)}
        title={COPY.hurtsTitle}
        body={swapFor(step.exerciseId, p, data, a.date) ? `${COPY.hurtsBody} Next up: ${exercise(swapFor(step.exerciseId, p, data, a.date)!).name}.` : COPY.hurtsNoSwap}
        confirm={swapFor(step.exerciseId, p, data, a.date) ? "Swap it" : "Skip it"}
        onConfirm={hurts}
        destructive={false}
      />
    </div>
  );
}

function RestView({ seconds, total, next, a, paused, onAdd, onSkip, onPause }: { seconds: number; total: number; next: Step; a: Active; paused: boolean; onAdd: () => void; onSkip: () => void; onPause: () => void }) {
  const ex = exercise(next.exerciseId);
  return (
    <main className="flex flex-1 flex-col items-center">
      <div className="mt-6">
        <Tag tone="soft">Rest</Tag>
      </div>
      <div className="relative mt-4">
        <Rings size={220} stroke={18} rings={[{ value: total ? seconds / total : 0, color: "var(--c-accent)", label: "Rest remaining" }]} />
        <p className="absolute inset-0 flex items-center justify-center text-[56px] font-bold tracking-[-0.03em] tabular" aria-live="polite">
          {formatClockSeconds(seconds)}
        </p>
      </div>
      <div className="mt-6 flex w-full items-center gap-3 rounded-[var(--radius-card)] bg-surface p-3">
        <span className="w-20 shrink-0 rounded-[12px] bg-raised p-1">
          <Figure id={next.exerciseId} playing={false} halo="var(--c-raised)" label={ex.name} />
        </span>
        <span className="min-w-0">
          <span className="block text-footnote font-semibold text-label-2">Up next · {phaseText(next, a)}</span>
          <span className="block truncate text-headline">{ex.name}</span>
          <span className="block text-subhead text-label-2 tabular">{amountText(next)}</span>
        </span>
      </div>
      <div className="mt-auto flex w-full flex-col gap-2 pb-4">
        <div className="flex gap-2">
          <Button variant="gray" size="md" className="flex-1" onClick={onAdd}>
            <Plus className="size-5" aria-hidden /> 15 s
          </Button>
          <Button variant="gray" size="md" className="flex-1" onClick={onPause}>
            {paused ? <Play className="size-5" aria-hidden /> : <Pause className="size-5" aria-hidden />} {paused ? "Resume" : "Pause"}
          </Button>
        </div>
        <Button onClick={onSkip}>
          <SkipForward className="size-5" aria-hidden /> Skip rest
        </Button>
      </div>
    </main>
  );
}

function FeedbackView({ step, value, setValue, kg, setKg, dumbbells, onFeel }: { step: Step; value: number; setValue: (v: number) => void; kg?: number; setKg: (v: number) => void; dumbbells: number[]; onFeel: (f: Feel) => void }) {
  const ex = exercise(step.exerciseId);
  const hold = ex.measure === "hold";
  const test = step.phase === "test";
  return (
    <main className="flex flex-1 flex-col">
      <div className="mt-3">
        <Tag>{ex.name}</Tag>
      </div>
      <h1 className="mt-2 text-title-1">{test ? (hold ? "How long did you hold?" : "How many did you do?") : "How did that feel?"}</h1>
      <div className="mt-5 rounded-[var(--radius-card)] bg-surface p-4">
        <p className="text-center text-subhead text-label-2">{hold ? "Seconds held" : ex.perSide ? "Reps each side" : "Reps done"}</p>
        <div className="mt-2 flex justify-center">
          <Stepper label={hold ? "Seconds" : "Reps"} value={value} onChange={setValue} min={0} max={hold ? 600 : 200} step={hold ? 5 : 1} size="lg" unit={hold ? "s" : undefined} />
        </div>
        {kg !== undefined && dumbbells.length ? (
          <div className="mt-4">
            <p className="text-center text-subhead text-label-2">Dumbbell weight</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {dumbbells.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={kg === w}
                  onClick={() => setKg(w)}
                  className={cn("h-10 min-w-12 rounded-full px-3 text-subhead font-semibold", kg === w ? "bg-primary text-on-primary" : "bg-fill text-label")}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-5 pb-4">
        {test ? (
          <Button onClick={() => onFeel("max")} arrow>
            Save
          </Button>
        ) : (
          (["easy", "right", "hard"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFeel(f)}
              className={cn(
                "flex min-h-[64px] w-full items-center justify-between rounded-[22px] px-5 text-left active:opacity-70",
                f === "right" ? "bg-accent text-on-accent" : "bg-surface text-label",
              )}
            >
              <span>
                <span className="block text-headline">{FEELS[f].title}</span>
                <span className={cn("block text-footnote", f === "right" ? "text-on-accent" : "text-label-2")}>{FEELS[f].detail}</span>
              </span>
              <span aria-hidden className="text-title-3">
                {f === "easy" ? "↑" : f === "right" ? "✓" : "↓"}
              </span>
            </button>
          ))
        )}
      </div>
    </main>
  );
}

function Summary({ session, records }: { session: SessionLog; records: Record_[] }) {
  const { data } = useStore();
  const router = useRouter();
  const saved = session.entries.length > 0 || session.kind === "recovery";
  const sets = session.entries.reduce((n, e) => n + e.sets.length, 0);
  const reps = session.entries.reduce((n, e) => n + e.sets.reduce((m, s) => m + (s.reps ?? 0) * (exercise(e.exerciseId).perSide ? 2 : 1), 0), 0);
  const levels = useMemo(() => (session.kind === "test" && data.profile ? deriveStates(data) : null), [session.kind, data]);

  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col bg-canvas px-4">
      <main className="flex flex-1 flex-col">
        <div className="mt-10 flex flex-col items-center text-center animate-[pop_500ms_ease-out]">
          <span className="flex size-24 items-center justify-center rounded-full bg-accent text-on-accent">
            {saved ? <Trophy className="size-10" aria-hidden /> : <X className="size-10" aria-hidden />}
          </span>
          <h1 className="mt-4 text-title-1">{saved ? (session.kind === "test" ? "Strength check done" : "Workout complete") : "Nothing saved"}</h1>
          {saved ? <p className="mt-1 text-body text-label-2">{formatDuration((session.endedAt - session.startedAt) / 1000)} · {KIND_TITLES[session.kind]}</p> : <p className="mt-1 text-body text-label-2">No sets were finished, so this one isn&apos;t in your history.</p>}
        </div>

        {saved && session.kind !== "test" && sets > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-2">
            <div className="rounded-[var(--radius-cell)] bg-surface p-3 text-center">
              <p className="text-title-1">{sets}</p>
              <p className="text-footnote text-label-2">sets</p>
            </div>
            <div className="rounded-[var(--radius-cell)] bg-surface p-3 text-center">
              <p className="text-title-1">{reps}</p>
              <p className="text-footnote text-label-2">reps</p>
            </div>
          </div>
        ) : null}

        {records.length ? (
          <section className="mt-6">
            <h2 className="px-1 pb-2.5 text-title-3">New this session</h2>
            <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
              {records.map((r, i) => (
                <li key={i} className="flex items-center gap-3 border-b border-separator/60 px-4 py-3 last:border-0">
                  {r.kind === "level" ? <Award className="size-5 shrink-0 text-accent-ink" aria-hidden /> : <Trophy className="size-5 shrink-0 text-accent-ink" aria-hidden />}
                  <span className="text-body">{r.text}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {levels ? (
          <section className="mt-6">
            <h2 className="px-1 pb-2.5 text-title-3">Where you start</h2>
            <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
              {(["pushH", "squat", "coreFront", "pullV"] as const).map((t) =>
                levels[t] ? (
                  <li key={t} className="flex items-center justify-between gap-3 border-b border-separator/60 px-4 py-3 last:border-0">
                    <span className="text-body">{exercise(levels[t]!.exerciseId).name}</span>
                    <span className="text-subhead text-label-2 tabular">
                      {levels[t]!.target}
                      {exercise(levels[t]!.exerciseId).measure === "hold" ? " s" : " reps"}
                    </span>
                  </li>
                ) : null,
              )}
            </ul>
            <p className="px-4 pt-1.5 text-footnote text-label-2">Each leaves 2–3 reps in the tank. The plan nudges these up as you go.</p>
          </section>
        ) : null}

        <div className="mt-auto flex flex-col gap-2 pt-6 pb-4">
          <Button onClick={() => router.replace("/today")} arrow>
            Done
          </Button>
          {saved ? (
            <Link href={`/session?id=${session.id}`} className="py-2 text-center text-body font-semibold text-accent-ink">
              See the details
            </Link>
          ) : null}
        </div>
      </main>
    </div>
  );
}
