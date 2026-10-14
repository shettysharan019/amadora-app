/**
 * Today's workout. The week is a rotation (upper, lower, easy…) chosen by schedule and goal;
 * each strength slot takes the person's current rung on that track, and the session is sized
 * to the minutes they have. A rough night or heavy soreness makes it lighter, both together
 * turn it into an easy day. See docs/arch-training-engine.md.
 */
import { COOLDOWN_IDS, WARMUP_IDS, exercise, type Track } from "@/lib/exercises/catalog";
import { weekday } from "@/lib/dates";
import type { Data, Goal, Profile, Readiness, SessionKind } from "@/lib/store/types";
import { deriveStates, type States } from "./progression";
import { allowed, isAvoided, ladderFor, rangeFor, repSeconds, restFor, setsFor } from "./rx";

export type PlanItem = {
  exerciseId: string;
  sets: number;
  reps?: number;
  seconds?: number;
  kg?: number;
  restS: number;
  track?: Track;
};

export type Plan = {
  kind: SessionKind;
  rotation: number | null;
  variant?: "A" | "B";
  light: boolean;
  warmup: PlanItem[];
  main: PlanItem[];
  cooldown: PlanItem[];
  /** Easy and conditioning days run the main block as rounds of timed work. */
  circuit?: { rounds: number; workS: number; restS: number };
  estSeconds: number;
};

export const KIND_TITLES: Record<SessionKind, string> = {
  upper: "Upper body",
  lower: "Lower body",
  full: "Full body",
  easy: "Easy day",
  conditioning: "Conditioning",
  recovery: "Recovery",
  test: "Strength check",
};

export const PRESET_DAYS: Record<Exclude<Profile["schedule"]["preset"], "custom">, number[]> = {
  daily: [0, 1, 2, 3, 4, 5, 6],
  weekdays: [1, 2, 3, 4, 5],
  four: [1, 2, 4, 5],
  three: [1, 3, 5],
};

export function trainingDays(p: Profile): number[] {
  return p.schedule.preset === "custom" ? p.schedule.days : PRESET_DAYS[p.schedule.preset];
}

export const isTrainingDay = (p: Profile, day: string) => trainingDays(p).includes(weekday(day));

/** The order sessions come in. Advancing happens on completion, so a missed day isn't lost. */
export function rotationFor(p: Profile): SessionKind[] {
  const n = trainingDays(p).length;
  const g: Goal = p.goal;
  const daily: SessionKind[] =
    g === "conditioning"
      ? ["upper", "lower", "conditioning", "upper", "lower", "conditioning", "recovery"]
      : g === "muscle"
        ? ["upper", "lower", "easy", "upper", "lower", "full", "recovery"]
        : ["upper", "lower", "easy", "upper", "lower", "easy", "recovery"];
  const five: SessionKind[] = g === "conditioning" ? ["full", "conditioning", "full", "conditioning", "full"] : ["upper", "lower", g === "muscle" ? "full" : "easy", "upper", "lower"];
  if (n >= 7) return daily;
  if (n === 6) return daily.slice(0, 6);
  if (n === 5) return five;
  if (n === 4) return ["upper", "lower", "upper", "lower"];
  return Array.from({ length: Math.max(1, n) }, () => "full" as SessionKind);
}

/** The rotation slot the next session fills, and the full-body variant it uses. */
export function nextRotation(data: Data): { index: number; variant: "A" | "B" } {
  const p = data.profile!;
  const rot = rotationFor(p);
  const done = data.sessions.filter((s) => s.rotation !== null && s.kind !== "test").sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  const last = done[done.length - 1];
  const index = last ? ((last.rotation ?? -1) + 1) % rot.length : 0;
  const fulls = done.filter((s) => s.kind === "full").length;
  return { index, variant: fulls % 2 === 0 ? "A" : "B" };
}

function slotsFor(kind: SessionKind, p: Profile, variant: "A" | "B"): Track[] {
  const pullMain: Track = p.bar ? "pullV" : "pullH";
  const arms: Track[] = p.goal === "muscle" ? ["biceps", "triceps"] : [];
  switch (kind) {
    case "upper":
      return ["pushH", pullMain, "pushV", ...(p.bar ? (["pullH"] as Track[]) : []), "coreFront", ...arms];
    case "lower":
      return ["squat", "hinge", "coreSide", "calf", "coreFront"];
    case "full":
      return variant === "A" ? ["squat", "pushH", pullMain, "coreFront", "hinge", "calf"] : ["hinge", "pushV", "pullH", "coreSide", "squat", "pushH"];
    default:
      return [];
  }
}

const WARMUPS: Record<"upper" | "lower" | "full", string[]> = {
  upper: ["march", "arm-circles", "cat-cow", "inchworm"],
  lower: ["march", "leg-swings", "hip-circles", "worlds-greatest-stretch", "good-morning"],
  full: ["march", "arm-circles", "worlds-greatest-stretch", "inchworm"],
};
const COOLDOWNS: Record<"upper" | "lower" | "full" | "recovery", string[]> = {
  upper: ["chest-opener", "shoulder-stretch", "childs-pose"],
  lower: ["hip-flexor-stretch", "seated-hamstring-stretch", "quad-stretch", "calf-stretch"],
  full: ["childs-pose", "hip-flexor-stretch", "seated-hamstring-stretch"],
  recovery: ["cat-cow", "childs-pose", "cobra", "hip-flexor-stretch", "seated-hamstring-stretch", "knees-to-chest", "chest-opener", "shoulder-stretch", "calf-stretch"],
};

const WARM_S = 30;
const COOL_S = 40;

function usable(id: string, p: Profile, data: Data, today: string) {
  return allowed(exercise(id), p) && !isAvoided(id, data.avoid, today);
}

function timed(ids: string[], seconds: number, count: number, p: Profile, data: Data, today: string): PlanItem[] {
  return ids
    .filter((id) => usable(id, p, data, today))
    .slice(0, count)
    .map((id) => ({ exerciseId: id, sets: 1, seconds: exercise(id).perSide ? seconds + 10 : seconds, restS: 0 }));
}

/** Seconds a strength item takes: work, a breath to set up, and rest between sets. */
export function itemSeconds(it: PlanItem, goal: Goal): number {
  const ex = exercise(it.exerciseId);
  const sides = ex.perSide ? 2 : 1;
  const work = it.seconds ? it.seconds * sides : (it.reps ?? 0) * repSeconds(it.exerciseId, goal) * sides;
  return it.sets * (work + 12) + (it.sets - 1) * it.restS + 20;
}

/** The rung to use today on a track, stepping around anything benched by "This hurts". */
function pickForTrack(track: Track, states: States, p: Profile, data: Data, today: string): PlanItem | null {
  const st = states[track];
  if (!st) return null;
  const ladder = ladderFor(track, p);
  let id = st.exerciseId;
  let target = st.target;
  if (isAvoided(id, data.avoid, today)) {
    const i = ladder.indexOf(id);
    const alt = [...ladder.slice(0, Math.max(0, i)).reverse(), ...ladder.slice(i + 1)].find((x) => !isAvoided(x, data.avoid, today));
    if (!alt) return null;
    id = alt;
    const r = rangeFor(exercise(alt), p.goal);
    target = r.lo + (r.hi - r.lo) / 2;
  }
  const ex = exercise(id);
  const item: PlanItem = { exerciseId: id, sets: setsFor(ex, p.goal, p.minutes), restS: restFor(ex, p.goal), track };
  if (ex.measure === "hold") item.seconds = Math.round(target);
  else item.reps = Math.round(target);
  if (ex.needs === "dumbbells") item.kg = st.kg;
  return item;
}

/** Fill a time budget: warm-up and cool-down first, then strength slots in priority order. */
function strengthPlan(kind: SessionKind, rotation: number | null, variant: "A" | "B", light: boolean, data: Data, today: string, minutes: number): Plan {
  const p = data.profile!;
  const states = deriveStates(data);
  const base = kind === "upper" || kind === "lower" ? kind : "full";
  const warmCount = minutes <= 15 ? 3 : 4;
  const warmup = timed(WARMUPS[base], WARM_S, warmCount, p, data, today);
  const cooldown = timed(COOLDOWNS[base], COOL_S, minutes <= 15 ? 2 : 3, p, data, today);
  const fixed = [...warmup, ...cooldown].reduce((s, it) => s + (it.seconds ?? 0) + 5, 0);
  const budget = minutes * 60 - fixed;

  const candidates = slotsFor(kind, p, variant)
    .map((t) => pickForTrack(t, states, p, data, today))
    .filter((x): x is PlanItem => !!x);
  if (light) for (const c of candidates) c.sets = Math.max(2, c.sets - 1);

  const main: PlanItem[] = [];
  let used = 0;
  for (const c of candidates) {
    const t = itemSeconds(c, p.goal);
    if (main.length < 2 || used + t <= budget) {
      main.push(c);
      used += t;
    }
  }
  // Two slots still over the budget (a 15-minute day): trim sets rather than drop a movement.
  for (const c of main) if (used > budget && c.sets > 2) {
    used -= itemSeconds(c, p.goal);
    c.sets -= 1;
    used += itemSeconds(c, p.goal);
  }
  return { kind, rotation, variant: kind === "full" ? variant : undefined, light, warmup, main, cooldown, estSeconds: fixed + used };
}

/** Rounds of 40 s work / 20 s rest. Easy days stay low-impact; conditioning days use the person's rungs. */
function circuitPlan(kind: "easy" | "conditioning", rotation: number | null, data: Data, today: string, minutes: number, light: boolean): Plan {
  const p = data.profile!;
  const states = deriveStates(data);
  const ok = (id: string) => usable(id, p, data, today);
  let moves: string[];
  if (kind === "easy") {
    moves = ["march", "bird-dog", "glute-bridge", "dead-bug", "step-jack"].filter(ok);
  } else {
    const squat = states.squat?.exerciseId ?? "squat";
    const push = states.pushH?.exerciseId ?? "knee-pushup";
    const jacks = ok("jumping-jack") ? "jumping-jack" : "step-jack";
    const knees = ok("high-knees") ? "high-knees" : "march";
    const thrust = ok("burpee") && (states.pushH && ["pushup", "diamond-pushup", "decline-pushup", "archer-pushup"].includes(states.pushH.exerciseId)) ? "burpee" : "squat-thrust";
    moves = [squat, push, "mountain-climber", jacks, knees, thrust].filter(ok);
  }
  const workS = kind === "easy" ? 40 : light ? 30 : 40;
  const restS = kind === "easy" ? 20 : light ? 30 : 20;
  const warmup = kind === "conditioning" ? timed(WARMUPS.full, WARM_S, 3, p, data, today) : [];
  const cooldown = timed(kind === "easy" ? COOLDOWNS.recovery.slice(0, 4) : COOLDOWNS.full, COOL_S, kind === "easy" ? 4 : 3, p, data, today);
  const fixed = [...warmup, ...cooldown].reduce((s, it) => s + (it.seconds ?? 0) + 5, 0);
  const round = moves.length * (workS + restS) + 30;
  const rounds = Math.max(1, Math.min(kind === "easy" ? 3 : 5, Math.floor((minutes * 60 - fixed) / round)));
  const main = moves.map((id) => ({ exerciseId: id, sets: rounds, seconds: workS, restS }));
  return { kind, rotation, light, warmup, main, cooldown, circuit: { rounds, workS, restS }, estSeconds: fixed + rounds * round };
}

function recoveryPlan(rotation: number | null, data: Data, today: string, minutes: number): Plan {
  const p = data.profile!;
  const count = Math.max(5, Math.min(9, Math.floor((Math.min(minutes, 25) * 60) / 55)));
  const cooldown = timed(COOLDOWNS.recovery, 45, count, p, data, today);
  return { kind: "recovery", rotation, light: false, warmup: [], main: [], cooldown, estSeconds: cooldown.reduce((s, it) => s + (it.seconds ?? 0) + 5, 0) };
}

export function planFor(kind: SessionKind, data: Data, today: string, opts: { rotation: number | null; variant?: "A" | "B"; minutes?: number; light?: boolean }): Plan {
  const minutes = opts.minutes ?? data.profile!.minutes;
  const light = !!opts.light;
  if (kind === "easy" || kind === "conditioning") return circuitPlan(kind, opts.rotation, data, today, minutes, light);
  if (kind === "recovery") return recoveryPlan(opts.rotation, data, today, minutes);
  return strengthPlan(kind, opts.rotation, opts.variant ?? "A", light, data, today, minutes);
}

/** Lighter after a poor night or real soreness; an easy day when it's both. */
export function readinessEffect(r?: Readiness): "normal" | "light" | "easy" {
  if (!r) return "normal";
  if (r.sleep === 1 && r.soreness === 3) return "easy";
  if (r.sleep === 1 || r.soreness === 3) return "light";
  return "normal";
}

/** The session the rotation calls for next, shaped by how someone feels today. */
export function planToday(data: Data, today: string, opts: { readiness?: Readiness; minutes?: number } = {}): Plan {
  const p = data.profile!;
  const { index, variant } = nextRotation(data);
  const kind = rotationFor(p)[index];
  const effect = readinessEffect(opts.readiness);
  if (effect === "easy" && kind !== "recovery" && kind !== "easy") {
    // An easy day instead, off-rotation: tomorrow still brings the session that was due.
    return planFor("easy", data, today, { rotation: null, minutes: opts.minutes });
  }
  return planFor(kind, data, today, { rotation: index, variant, minutes: opts.minutes, light: effect === "light" });
}

/** What's coming up, for the week strip: the next few rotation slots in order. */
export function upcoming(data: Data, count: number): SessionKind[] {
  const rot = rotationFor(data.profile!);
  const { index } = nextRotation(data);
  return Array.from({ length: count }, (_, i) => rot[(index + i) % rot.length]);
}

export const COOLDOWN_ALL = COOLDOWN_IDS;
export const WARMUP_ALL = WARMUP_IDS;
