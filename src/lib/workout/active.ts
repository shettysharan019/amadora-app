/**
 * A workout in progress. A plan flattens into steps (every set of every exercise, in order);
 * the player walks them, the person's feedback lands in `logs`, and `finish` turns the lot into
 * a `SessionLog`. The whole object is saved after each step, so closing the app mid-workout
 * resumes where it left off. See docs/arch-training-engine.md.
 */
import { exercise } from "@/lib/exercises/catalog";
import { isAvoided, ladderFor, rangeFor } from "@/lib/engine/rx";
import type { Plan, PlanItem } from "@/lib/engine/plan";
import type { Data, EntryLog, Profile, Readiness, SessionKind, SessionLog, SetLog } from "@/lib/store/types";

export type Phase = "warmup" | "main" | "cooldown" | "test";
export type TestOf = "push" | "squat" | "plank" | "pull" | "hang";

export type Step = {
  phase: Phase;
  exerciseId: string;
  set: number;
  sets: number;
  reps?: number;
  seconds?: number;
  kg?: number;
  restS: number;
  /** Circuit work: timed, no per-set feedback. */
  circuit?: boolean;
  round?: number;
  testOf?: TestOf;
};

export type Active = {
  id: string;
  date: string;
  startedAt: number;
  kind: SessionKind;
  rotation: number | null;
  variant?: "A" | "B";
  light: boolean;
  readiness?: Readiness;
  steps: Step[];
  index: number;
  logs: Record<number, SetLog>;
  /** Planned exercise → what replaced it after "This hurts". */
  swaps: Record<string, string>;
  skipped: Phase[];
};

const itemSteps = (it: PlanItem, phase: Phase): Step[] =>
  Array.from({ length: it.sets }, (_, i) => ({
    phase,
    exerciseId: it.exerciseId,
    set: i + 1,
    sets: it.sets,
    reps: it.reps,
    seconds: it.seconds,
    kg: it.kg,
    restS: i < it.sets - 1 ? it.restS : 0,
  }));

export function stepsFor(plan: Plan): Step[] {
  const warm = plan.warmup.flatMap((it) => itemSteps(it, "warmup"));
  const cool = plan.cooldown.flatMap((it) => itemSteps(it, "cooldown"));
  let main: Step[];
  if (plan.circuit) {
    const { rounds, workS, restS } = plan.circuit;
    main = [];
    for (let r = 1; r <= rounds; r++)
      plan.main.forEach((it, i) => main.push({ phase: "main", exerciseId: it.exerciseId, set: r, sets: rounds, seconds: workS, restS: r === rounds && i === plan.main.length - 1 ? 0 : restS, circuit: true, round: r }));
  } else {
    main = plan.main.flatMap((it, i) => {
      const steps = itemSteps(it, "main");
      // A longer breather when moving to the next exercise.
      if (i < plan.main.length - 1) steps[steps.length - 1].restS = Math.min(60, it.restS);
      return steps;
    });
  }
  return [...warm, ...main, ...cool];
}

/** The strength check: a short warm-up, then one max effort per movement. */
export function testSteps(p: Profile): Step[] {
  const warm: Step[] = ["march", "arm-circles", "worlds-greatest-stretch"].map((id) => ({ phase: "warmup", exerciseId: id, set: 1, sets: 1, seconds: 30, restS: 0 }));
  const tests: Step[] = [
    { phase: "test", exerciseId: "pushup", set: 1, sets: 1, restS: 90, testOf: "push" },
    { phase: "test", exerciseId: "squat", set: 1, sets: 1, restS: 90, testOf: "squat" },
    { phase: "test", exerciseId: "plank", set: 1, sets: 1, restS: p.bar ? 90 : 0, testOf: "plank" },
  ];
  if (p.bar) tests.push({ phase: "test", exerciseId: "pullup", set: 1, sets: 1, restS: 0, testOf: "pull" });
  return [...warm, ...tests];
}

/** The replacement for an exercise that hurts: an easier rung of the same track, else nothing. */
export function swapFor(id: string, p: Profile, data: Data, today: string): string | null {
  const ex = exercise(id);
  if (!ex.track) return null;
  const ladder = ladderFor(ex.track, p).filter((x) => x !== id && !isAvoided(x, data.avoid, today));
  const i = ladderFor(ex.track, p).indexOf(id);
  const easier = ladder.filter((x) => ladderFor(ex.track!, p).indexOf(x) < i);
  return easier[easier.length - 1] ?? null;
}

/** Point every remaining set of `from` at `to` (or drop them when there's no swap). */
export function applySwap(a: Active, from: string, to: string | null, p: Profile): Active {
  const steps = a.steps.flatMap((s, i) => {
    if (i < a.index || s.exerciseId !== from) return [s];
    if (!to) return i === a.index ? [{ ...s, restS: 0 }] : [];
    const ex = exercise(to);
    const r = rangeFor(ex, p.goal);
    const mid = Math.round((r.lo + r.hi) / 2);
    return [{ ...s, exerciseId: to, reps: ex.measure === "reps" ? mid : undefined, seconds: ex.measure === "hold" ? mid : undefined, kg: undefined }];
  });
  return { ...a, steps, swaps: { ...a.swaps, [from]: to ?? from } };
}

/** Turn a finished (or ended-early) workout into what gets saved. */
export function finish(a: Active, endedAt: number): SessionLog {
  const entries: EntryLog[] = [];
  const reverseSwap = Object.fromEntries(Object.entries(a.swaps).map(([from, to]) => [to, from]));
  a.steps.forEach((s, i) => {
    const log = a.logs[i];
    if (!log || s.phase === "warmup" || s.phase === "cooldown") return;
    let entry = entries.find((e) => e.exerciseId === s.exerciseId && !!e.circuit === !!s.circuit);
    if (!entry) {
      entry = { exerciseId: s.exerciseId, sets: [] };
      if (s.circuit) entry.circuit = true;
      if (reverseSwap[s.exerciseId] && reverseSwap[s.exerciseId] !== s.exerciseId) entry.swappedFrom = reverseSwap[s.exerciseId];
      if (!s.circuit && s.phase === "main") entry.target = { reps: s.reps, seconds: s.seconds, kg: s.kg };
      entries.push(entry);
    }
    entry.sets.push(log);
  });
  return {
    id: a.id,
    date: a.date,
    startedAt: a.startedAt,
    endedAt,
    kind: a.kind,
    rotation: a.rotation,
    variant: a.variant,
    readiness: a.readiness,
    entries,
    source: "guided",
    warmup: a.steps.some((s) => s.phase === "warmup") ? !a.skipped.includes("warmup") : undefined,
    cooldown: a.steps.some((s) => s.phase === "cooldown") ? !a.skipped.includes("cooldown") : undefined,
  };
}

export const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
