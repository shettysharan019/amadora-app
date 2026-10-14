/**
 * Strength scores, 0–100, per movement pattern, per muscle and overall.
 *
 * 1. Each working set becomes an estimated one-rep max: the load (body-weight share from the
 *    catalog, plus dumbbells) and the reps the set *could* have reached — reps done plus the
 *    reps left in reserve its feel implies (Zourdos et al. 2016) — through Wathan's equation,
 *    the most accurate of the common formulas in LeSuer et al. (1997). Reps cap at 20.
 * 2. That max, relative to body weight, is placed on population standards for the matching
 *    barbell lift (bench, overhead press, weighted pull-up, row, squat, deadlift): 20 untrained
 *    → 40 novice → 60 intermediate → 80 advanced → 100 elite.
 * 3. Core uses hold time against plank norms; calves use the single-leg heel-rise test norms
 *    (Hébert-Losier et al. 2009).
 * 4. Muscles take a weighted blend of the patterns that train them.
 *
 * The best set in the last six weeks counts, so a score drifts down if a movement is dropped.
 * Full reasoning and limits: docs/arch-strength-score.md.
 */
import { MUSCLES, exercise, type Muscle, type Track } from "@/lib/exercises/catalog";
import { addDays } from "@/lib/dates";
import type { Data, Feel, Sex, SetLog } from "@/lib/store/types";

export const PATTERNS = ["pushH", "pushV", "pullV", "pullH", "squat", "hinge", "core", "calf"] as const;
export type Pattern = (typeof PATTERNS)[number];

export const PATTERN_NAMES: Record<Pattern, string> = {
  pushH: "Push",
  pushV: "Overhead",
  pullV: "Pull-up",
  pullH: "Row",
  squat: "Squat",
  hinge: "Hinge",
  core: "Core",
  calf: "Calves",
};

const PATTERN_OF: Partial<Record<Track, Pattern>> = {
  pushH: "pushH",
  pushV: "pushV",
  pullV: "pullV",
  pullH: "pullH",
  squat: "squat",
  hinge: "hinge",
  coreFront: "core",
  coreSide: "core",
  calf: "calf",
};

/** e1RM / body weight at scores 20, 40, 60, 80, 100. */
const STANDARDS: Record<"pushH" | "pushV" | "pullV" | "pullH" | "squat" | "hinge", { male: number[]; female: number[] }> = {
  pushH: { male: [0.5, 0.75, 1.0, 1.5, 2.0], female: [0.25, 0.5, 0.75, 1.0, 1.4] },
  pushV: { male: [0.35, 0.55, 0.75, 1.0, 1.35], female: [0.2, 0.35, 0.5, 0.7, 0.9] },
  // Body weight plus anything added: one strict pull-up is ~0.95.
  pullV: { male: [0.8, 1.05, 1.25, 1.5, 1.8], female: [0.55, 0.8, 1.0, 1.2, 1.45] },
  pullH: { male: [0.35, 0.6, 0.85, 1.15, 1.5], female: [0.2, 0.4, 0.6, 0.8, 1.05] },
  squat: { male: [0.75, 1.25, 1.5, 2.25, 2.75], female: [0.5, 0.75, 1.25, 1.5, 2.0] },
  // Deadlift standards × 0.8: home hinge work never tests a full deadlift.
  hinge: { male: [0.8, 1.2, 1.6, 2.0, 2.4], female: [0.4, 0.8, 1.0, 1.4, 2.0] },
};
/** Plank-equivalent seconds at 20…100. */
const CORE = [20, 45, 75, 120, 180];
/** Single-leg heel-rise reps at 20…100. */
const CALF = [5, 15, 25, 35, 45];

/** Seconds of plank one second (or one rep) of each core exercise is worth. */
const CORE_FACTOR: Record<string, { perSecond?: number; perRep?: number }> = {
  plank: { perSecond: 1 },
  "hollow-hold": { perSecond: 2 },
  "knee-side-plank": { perSecond: 0.7 },
  "side-plank": { perSecond: 1.3 },
  "dead-bug": { perRep: 1.6 },
  "plank-shoulder-tap": { perRep: 3.2 },
};

/** Reps left in the tank a feel stands for (RIR). */
export const RIR: Record<Feel, number> = { easy: 4, right: 2, hard: 0, max: 0 };

/** How many dumbbells an exercise's `kg` counts: two hands, or one held in both. */
const DB_COUNT: Record<string, number> = {
  "db-floor-press": 2,
  "db-overhead-press": 2,
  "db-row": 2, // one arm, scored as a bilateral equivalent
  "db-bent-row": 2,
  "db-rdl": 2,
  "goblet-squat": 1,
  "db-split-squat": 2,
};

/** Wathan (1994): 1RM = 100·w / (48.8 + 53.8·e^(−0.075·reps)). */
export function wathan(load: number, reps: number): number {
  const r = Math.min(20, Math.max(1, reps));
  return (100 * load) / (48.8 + 53.8 * Math.exp(-0.075 * r));
}

/** Linear between the five anchors; below the first, proportional from zero. */
export function placeOn(anchors: number[], value: number): number {
  if (value <= 0) return 0;
  if (value < anchors[0]) return (20 * value) / anchors[0];
  for (let i = 1; i < anchors.length; i++) {
    if (value < anchors[i]) return 20 * i + (20 * (value - anchors[i - 1])) / (anchors[i] - anchors[i - 1]);
  }
  return 100;
}

function standards(pattern: keyof typeof STANDARDS, sex: Sex): number[] {
  const s = STANDARDS[pattern];
  if (sex === "male") return s.male;
  if (sex === "female") return s.female;
  return s.male.map((m, i) => (m + s.female[i]) / 2);
}

/** One set's score on its pattern, or null when the set says nothing about strength. */
export function setScore(exerciseId: string, set: SetLog, bodyKg: number, sex: Sex): { pattern: Pattern; score: number } | null {
  const ex = exercise(exerciseId);
  const pattern = ex.track ? PATTERN_OF[ex.track] : undefined;
  if (!pattern || bodyKg <= 0) return null;
  const rir = RIR[set.feel];

  if (pattern === "core") {
    const f = CORE_FACTOR[exerciseId];
    if (!f) return null;
    const eq = f.perSecond ? ((set.seconds ?? 0) + rir * 5) * f.perSecond : ((set.reps ?? 0) + rir) * (f.perRep ?? 0);
    return { pattern, score: placeOn(CORE, eq) };
  }
  if (pattern === "calf") {
    const reps = (set.reps ?? 0) + rir;
    return { pattern, score: placeOn(CALF, exerciseId === "single-leg-calf-raise" ? reps : reps / 2.5) };
  }
  // Rungs below a real pull or row: capped low scores, so starting out still shows.
  if (exerciseId === "dead-hang") return { pattern, score: Math.min(16, (set.seconds ?? 0) * 0.3) };
  if (exerciseId === "scap-pullup") return { pattern, score: Math.min(22, 14 + (set.reps ?? 0) * 0.6) };
  if (exerciseId === "superman") return { pattern, score: Math.min(14, (set.reps ?? 0) * 0.8) };

  const external = (set.kg ?? 0) * (DB_COUNT[exerciseId] ?? 0);
  const load = (ex.load ?? 0) * bodyKg + external;
  if (load <= 0 || !set.reps) return null;
  const ratio = wathan(load, set.reps + rir) / bodyKg;
  return { pattern, score: placeOn(standards(pattern, sex), ratio) };
}

/** Which patterns build each muscle, and how much. */
export const MUSCLE_PATTERNS: Record<Muscle, Partial<Record<Pattern, number>>> = {
  chest: { pushH: 1 },
  frontDelts: { pushH: 0.5, pushV: 0.5 },
  sideDelts: { pushV: 1 },
  rearDelts: { pullH: 0.7, pullV: 0.3 },
  biceps: { pullV: 0.6, pullH: 0.4 },
  triceps: { pushH: 0.5, pushV: 0.5 },
  forearms: { pullV: 0.6, pullH: 0.4 },
  traps: { pullH: 0.7, pullV: 0.3 },
  lats: { pullV: 0.7, pullH: 0.3 },
  lowerBack: { hinge: 0.7, core: 0.3 },
  abs: { core: 1 },
  obliques: { core: 1 },
  glutes: { hinge: 0.6, squat: 0.4 },
  quads: { squat: 1 },
  hamstrings: { hinge: 1 },
  calves: { calf: 1 },
};

export const REGIONS = { upper: ["pushH", "pushV", "pullV", "pullH"], lower: ["squat", "hinge", "calf"], core: ["core"] } as const satisfies Record<string, readonly Pattern[]>;
export type Region = keyof typeof REGIONS;
const REGION_WEIGHT: Record<Region, number> = { upper: 0.4, lower: 0.4, core: 0.2 };

export type Scores = {
  patterns: Partial<Record<Pattern, number>>;
  muscles: Partial<Record<Muscle, number>>;
  regions: Partial<Record<Region, number>>;
  overall: number | null;
};

const WINDOW_DAYS = 42;

function bodyWeightOn(data: Data, day: string): number {
  const before = data.weights.filter((w) => w.date <= day).sort((a, b) => a.date.localeCompare(b.date));
  return before.length ? before[before.length - 1].kg : data.profile?.weightKg ?? 0;
}

function blend(parts: Partial<Record<string, number>>, values: Partial<Record<string, number>>): number | undefined {
  let sum = 0;
  let w = 0;
  for (const [k, weight] of Object.entries(parts)) {
    const v = values[k];
    if (v === undefined || !weight) continue;
    sum += v * weight;
    w += weight;
  }
  return w ? sum / w : undefined;
}

/** Scores as they stood at the end of `asOf` (a day key). */
export function scoresOn(data: Data, asOf: string): Scores {
  const p = data.profile;
  const empty: Scores = { patterns: {}, muscles: {}, regions: {}, overall: null };
  if (!p) return empty;
  const from = addDays(asOf, -WINDOW_DAYS);
  const patterns: Partial<Record<Pattern, number>> = {};
  for (const s of data.sessions) {
    if (s.date > asOf || s.date <= from) continue;
    const bw = bodyWeightOn(data, s.date);
    for (const e of s.entries) {
      if (e.circuit) continue;
      for (const set of e.sets) {
        const r = setScore(e.exerciseId, set, bw, p.sex);
        if (r && r.score > (patterns[r.pattern] ?? -1)) patterns[r.pattern] = r.score;
      }
    }
  }
  const muscles: Partial<Record<Muscle, number>> = {};
  for (const m of MUSCLES) {
    const v = blend(MUSCLE_PATTERNS[m], patterns);
    if (v !== undefined) muscles[m] = v;
  }
  const regions: Partial<Record<Region, number>> = {};
  for (const [r, ps] of Object.entries(REGIONS) as [Region, readonly Pattern[]][]) {
    const vals = ps.map((x) => patterns[x]).filter((v): v is number => v !== undefined);
    if (vals.length) regions[r] = vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  const overall = blend(REGION_WEIGHT, regions);
  return { patterns, muscles, regions, overall: overall ?? null };
}

/** Overall and region scores at the end of each of the last `weeks` weeks, oldest first. */
export function scoreHistory(data: Data, today: string, weeks: number): { day: string; overall: number | null; regions: Scores["regions"] }[] {
  return Array.from({ length: weeks }, (_, i) => {
    const day = addDays(today, -7 * (weeks - 1 - i));
    const s = scoresOn(data, day);
    return { day, overall: s.overall, regions: s.regions };
  });
}

export function scoreLabel(score: number): string {
  if (score < 20) return "Getting started";
  if (score < 40) return "Novice";
  if (score < 60) return "Intermediate";
  if (score < 80) return "Advanced";
  return "Elite";
}
