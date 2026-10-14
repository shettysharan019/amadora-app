/**
 * Prescription rules: which exercises someone can do, the rep or time range each one works
 * in for their goal, and how long a rep takes. Every number that shapes "how hard" lives
 * here, so tuning the programme is a one-file change. See docs/arch-training-engine.md.
 */
import { DB_LADDERS, LADDERS, exercise, type Exercise, type Track } from "@/lib/exercises/catalog";
import { MOTIONS } from "@/lib/figures/motions";
import { cycleSeconds } from "@/lib/figures/rig";
import type { Avoid, Goal, Profile } from "@/lib/store/types";

export type Range = { lo: number; hi: number; step: number };

/** Per-exercise ranges where the goal's default would be silly (nobody does 15 pull-ups to start). */
const OVERRIDE: Record<string, [number, number]> = {
  "dead-hang": [10, 45],
  "scap-pullup": [6, 12],
  "negative-pullup": [3, 6],
  chinup: [3, 10],
  pullup: [3, 10],
  "archer-pushup": [4, 10],
  "assisted-pistol": [4, 10],
  "single-leg-calf-raise": [10, 20],
  "calf-raise": [12, 25],
  "dead-bug": [6, 12],
  "plank-shoulder-tap": [8, 16],
  superman: [8, 15],
  "side-plank": [15, 45],
  "knee-side-plank": [15, 40],
  "hollow-hold": [15, 45],
};

export function rangeFor(ex: Exercise, goal: Goal): Range {
  const step = ex.measure === "hold" ? 5 : 1;
  let [lo, hi] = OVERRIDE[ex.id] ?? (ex.measure === "hold" ? [20, 60] : ex.perSide ? [6, 12] : [8, 15]);
  // Conditioning works in longer sets; pull-ups and holds stay put, they are already endurance-limited.
  if (goal === "conditioning" && ex.measure === "reps" && !OVERRIDE[ex.id]) [lo, hi] = [lo + 4, hi + 5];
  return { lo, hi, step };
}

/** Rest between sets, by goal. Core and calves recover faster. */
export function restFor(ex: Exercise, goal: Goal): number {
  const base = goal === "muscle" ? 90 : goal === "conditioning" ? 45 : 75;
  if (ex.track === "coreFront" || ex.track === "coreSide" || ex.track === "calf") return Math.min(base, 45);
  if (ex.track === "pullV" && goal !== "conditioning") return base + 15;
  return base;
}

/** Working sets for a main-block exercise. */
export function setsFor(ex: Exercise, goal: Goal, minutes: number): number {
  if (ex.track === "coreFront" || ex.track === "coreSide" || ex.track === "calf") return 2;
  if (goal === "muscle" && minutes >= 45) return 4;
  if (goal === "conditioning") return 2;
  return 3;
}

/**
 * Seconds per rep. The figure's own cycle is the tempo; muscle goals slow it by a third, which
 * mostly lengthens the lowering — the part that builds the most muscle per rep.
 */
export function repSeconds(id: string, goal: Goal): number {
  const m = MOTIONS[id];
  if (!m || m.hold) return 0;
  const perCycle = m.count?.length ?? 1;
  return (cycleSeconds(m) / perCycle) * (goal === "muscle" ? 1.3 : 1);
}

/** How much slower than the figure's default the figure should move for this goal. */
export const tempoScale = (goal: Goal) => (goal === "muscle" ? 1.3 : 1);

/** True while an exercise is benched after "This hurts". */
export function isAvoided(id: string, avoid: Record<string, Avoid>, today: string): boolean {
  const a = avoid[id];
  return !!a && (a.until > today || a.until === "ask");
}

/** Whether a person's gear and joints allow an exercise at all (ignoring "This hurts"). */
export function allowed(ex: Exercise, p: Profile): boolean {
  if (ex.needs === "bar" && !p.bar) return false;
  if (ex.needs === "dumbbells" && p.dumbbells.length === 0) return false;
  if (ex.stress?.some((j) => p.problemAreas.includes(j))) return false;
  if (ex.impact && p.problemAreas.includes("knees")) return false;
  return true;
}

/** Tracks where dumbbells replace the bodyweight ladder when someone has them. */
const DB_FIRST: Track[] = ["pushV", "pullH", "hinge", "triceps"];

/** The ladder a person climbs for a track, filtered to what they can do. Empty when none. */
export function ladderFor(track: Track, p: Profile): string[] {
  const db = DB_LADDERS[track];
  const source = p.dumbbells.length && db && DB_FIRST.includes(track) ? db : LADDERS[track];
  return source.filter((id) => allowed(exercise(id), p));
}

export const isWeighted = (id: string) => exercise(id).needs === "dumbbells";

/** The next dumbbell up (or down) from `kg` in someone's set. */
export function stepWeight(p: Profile, kg: number, dir: 1 | -1): number {
  const ws = [...p.dumbbells].sort((a, b) => a - b);
  if (!ws.length) return kg;
  if (dir === 1) return ws.find((w) => w > kg) ?? ws[ws.length - 1];
  return [...ws].reverse().find((w) => w < kg) ?? ws[0];
}

/** A sensible first weight: light for arms and presses, moderate for rows, hinges and squats. */
export function startWeight(p: Profile, id: string): number {
  const ws = [...p.dumbbells].sort((a, b) => a - b);
  if (!ws.length) return 0;
  const heavy = ["db-row", "db-bent-row", "db-rdl", "goblet-squat", "db-split-squat"].includes(id);
  return ws[Math.min(ws.length - 1, Math.floor((ws.length - 1) * (heavy ? 0.4 : 0.15)))];
}
