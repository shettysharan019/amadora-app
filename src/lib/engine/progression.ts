/**
 * Where someone is on every track, worked out by replaying their history from the first test.
 * Nothing here is stored: edit or delete an old workout and the levels simply re-derive.
 *
 * The rule is double progression with a reps-in-reserve cap: every set should end with 2–3
 * good reps left. "Just right" adds a rep next time, "Too easy" adds two, "Couldn't finish"
 * twice in a row takes some away. Past the top of the range you move up the ladder (or up a
 * dumbbell) and start again at the bottom. See docs/arch-training-engine.md.
 */
import { TRACKS, exercise, type Track } from "@/lib/exercises/catalog";
import type { Data, EntryLog, Profile, SessionLog } from "@/lib/store/types";
import { ladderFor, rangeFor, startWeight, stepWeight } from "./rx";
import { wathan } from "./scores";

export type TrackState = {
  exerciseId: string;
  /** Reps per set (per side for one-sided moves) or seconds per hold. */
  target: number;
  kg?: number;
  /** Consecutive sessions with a "Couldn't finish". */
  hard: number;
};

export type States = Partial<Record<Track, TrackState>>;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Where a track starts before any test result says otherwise. */
function defaultState(track: Track, p: Profile, s: States): TrackState | undefined {
  const ladder = ladderFor(track, p);
  if (!ladder.length) return undefined;
  const pick = (id: string) => (ladder.includes(id) ? id : ladder[0]);
  let id = ladder[0];
  switch (track) {
    case "pushH":
      id = pick("knee-pushup");
      break;
    case "squat":
      id = pick("squat");
      break;
    case "coreFront":
      id = pick("plank");
      break;
    case "pushV": {
      const strong = s.pushH && ["pushup", "diamond-pushup", "decline-pushup", "archer-pushup"].includes(s.pushH.exerciseId);
      id = strong ? pick("pike-pushup") : ladder[0];
      break;
    }
    case "pullH":
      id = pick(p.dumbbells.length ? "db-row" : "door-row");
      break;
    case "coreSide":
      id = s.coreFront && s.coreFront.exerciseId === "plank" && s.coreFront.target >= 45 ? pick("side-plank") : ladder[0];
      break;
    case "biceps":
      id = pick("db-hammer-curl");
      break;
  }
  const ex = exercise(id);
  const r = rangeFor(ex, p.goal);
  return { exerciseId: id, target: r.lo + (ex.measure === "hold" ? 0 : 2), kg: ex.needs === "dumbbells" ? startWeight(p, id) : undefined, hard: 0 };
}

/**
 * A test result sets a track's starting point: ~60% of a max effort leaves the 2–3 reps in
 * reserve every set should end with. Too few? Drop a rung (each easier rung is worth ~1.5×
 * the reps). Too many? Climb one.
 */
export function seedFromMax(track: Track, p: Profile, testedId: string, max: number): TrackState | undefined {
  const ladder = ladderFor(track, p);
  if (!ladder.length) return undefined;
  let idx = Math.max(0, ladder.indexOf(testedId));
  let currentMax = max;
  let value = Math.round(currentMax * 0.6);
  let r = rangeFor(exercise(ladder[idx]), p.goal);
  while (value < r.lo && idx > 0) {
    currentMax = repsAtEasier(ladder[idx], ladder[idx - 1], currentMax);
    idx--;
    value = Math.round(currentMax * 0.6);
    r = rangeFor(exercise(ladder[idx]), p.goal);
  }
  if (value > r.hi && idx < ladder.length - 1) {
    idx++;
    r = rangeFor(exercise(ladder[idx]), p.goal);
    value = r.lo;
  }
  return { exerciseId: ladder[idx], target: clamp(value, r.lo, r.hi), hard: 0 };
}

/**
 * Max reps on an easier rung, from max reps on a harder one: hold the estimated 1RM fixed
 * and solve Wathan's equation for the lighter load. Without loads, assume 1.5×.
 */
export function repsAtEasier(fromId: string, toId: string, max: number): number {
  const a = exercise(fromId).load;
  const b = exercise(toId).load;
  if (!a || !b || b >= a) return Math.round(max * 1.5);
  const oneRm = wathan(a, max);
  const x = (100 * b) / oneRm - 48.8;
  if (x <= 0) return 40;
  return Math.min(40, Math.round(-Math.log(x / 53.8) / 0.075));
}

/** The pull-up test: reps if any, otherwise the dead hang decides the rung. */
export function seedPull(p: Profile, pullups: number, hangSeconds: number): TrackState | undefined {
  const ladder = ladderFor("pullV", p);
  if (!ladder.length) return undefined;
  const at = (id: string, target: number): TrackState => ({ exerciseId: ladder.includes(id) ? id : ladder[0], target, hard: 0 });
  if (pullups >= 5) return at("pullup", clamp(Math.round(pullups * 0.6), 3, 10));
  if (pullups >= 3) return at("chinup", 3);
  if (pullups >= 1) return at("negative-pullup", 3);
  if (hangSeconds >= 30) return at("negative-pullup", 3);
  if (hangSeconds >= 15) return at("scap-pullup", 6);
  return at("dead-hang", clamp(Math.round(hangSeconds * 0.6), 10, 45));
}

/** Test entries are tagged by the exercise tested; the session's order is the protocol's. */
export function applyTest(session: SessionLog, p: Profile, s: States): States {
  const next = { ...s };
  let pullups = -1;
  let hang = 0;
  for (const e of session.entries) {
    const best = Math.max(0, ...e.sets.map((x) => x.reps ?? x.seconds ?? 0));
    const ex = exercise(e.exerciseId);
    if (ex.track === "pushH") next.pushH = seedFromMax("pushH", p, e.exerciseId, best) ?? next.pushH;
    else if (ex.track === "squat") next.squat = seedFromMax("squat", p, e.exerciseId, best) ?? next.squat;
    else if (e.exerciseId === "plank") {
      const st = seedFromMax("coreFront", p, "plank", best);
      if (best < 20) next.coreFront = { exerciseId: "dead-bug", target: 8, hard: 0 };
      else if (st) next.coreFront = st;
    } else if (e.exerciseId === "pullup") pullups = best;
    else if (e.exerciseId === "dead-hang") hang = best;
  }
  if (pullups >= 0 || hang > 0) next.pullV = seedPull(p, Math.max(0, pullups), hang) ?? next.pullV;
  return next;
}

const done = (e: EntryLog) => e.sets.map((x) => x.reps ?? x.seconds ?? 0);

/** One session's worth of feedback applied to one track. */
export function progress(state: TrackState, entry: EntryLog, p: Profile): TrackState {
  const ladder = ladderFor(exercise(state.exerciseId).track!, p);
  const ex = exercise(entry.exerciseId);
  const r = rangeFor(ex, p.goal);
  const feels = entry.sets.map((x) => x.feel);
  const values = done(entry);
  if (!values.length) return state;

  // Someone logged a different rung than planned (a manual log, an old plan): adopt it.
  let s: TrackState = entry.exerciseId === state.exerciseId ? { ...state } : { exerciseId: entry.exerciseId, target: clamp(Math.round(Math.min(...values)), r.lo, r.hi), kg: entry.sets[0]?.kg, hard: 0 };
  const target = s.target;
  const hit = values.every((v) => v >= target);
  const easy = feels.filter((f) => f === "easy").length;
  const hard = feels.includes("hard");

  if (hard && !hit) {
    s.hard += 1;
    if (s.hard >= 2) {
      s.hard = 0;
      s.target -= r.step * 2;
    }
  } else {
    s.hard = 0;
    if (easy * 2 >= feels.length) s.target += r.step * 2;
    else if (hit) s.target += r.step;
    // Did clearly more than asked and called it right: meet them where they are.
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    if (avg >= target + r.step * 2) s.target = Math.max(s.target, Math.floor(avg) + (ex.measure === "hold" ? 0 : 1));
  }

  if (s.target > r.hi) {
    const i = ladder.indexOf(s.exerciseId);
    if (ex.needs === "dumbbells" && s.kg !== undefined && stepWeight(p, s.kg, 1) > s.kg) {
      s = { ...s, kg: stepWeight(p, s.kg, 1), target: r.lo };
    } else if (i >= 0 && i < ladder.length - 1) {
      const nextEx = exercise(ladder[i + 1]);
      const nr = rangeFor(nextEx, p.goal);
      s = { exerciseId: nextEx.id, target: nr.lo, hard: 0, kg: nextEx.needs === "dumbbells" ? s.kg ?? startWeight(p, nextEx.id) : undefined };
    } else {
      // Top of the ladder: keep growing, slowly.
      s.target = Math.min(s.target, Math.round(r.hi * 1.5));
    }
  } else if (s.target < r.lo) {
    const i = ladder.indexOf(s.exerciseId);
    if (ex.needs === "dumbbells" && s.kg !== undefined && stepWeight(p, s.kg, -1) < s.kg) {
      s = { ...s, kg: stepWeight(p, s.kg, -1), target: r.hi - r.step * 2 };
    } else if (i > 0) {
      const prev = exercise(ladder[i - 1]);
      const pr = rangeFor(prev, p.goal);
      s = { exerciseId: prev.id, target: pr.hi - pr.step * 2, hard: 0, kg: s.kg };
    } else s.target = r.lo;
  }
  if (ex.needs === "dumbbells" && s.kg === undefined) s.kg = entry.sets[0]?.kg ?? startWeight(p, ex.id);
  return s;
}

function sorted(sessions: SessionLog[]) {
  return [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
}

/** Every track's current state, from the full history. */
export function deriveStates(data: Data, upTo?: { date: string; startedAt: number }): States {
  const p = data.profile;
  if (!p) return {};
  let s: States = {};
  for (const session of sorted(data.sessions)) {
    if (upTo && (session.date > upTo.date || (session.date === upTo.date && session.startedAt >= upTo.startedAt))) break;
    if (session.kind === "test") {
      s = applyTest(session, p, s);
      continue;
    }
    for (const e of session.entries) {
      if (e.circuit || e.swappedFrom) continue;
      const ex = exercise(e.exerciseId);
      if (!ex.track || ex.role !== "strength") continue;
      const current = s[ex.track] ?? defaultState(ex.track, p, s);
      if (!current) continue;
      s[ex.track] = progress(current, e, p);
    }
  }
  // Tracks never trained yet start from sensible defaults (and the gear someone has now).
  for (const t of TRACKS) {
    const ladder = ladderFor(t, p);
    const cur = s[t];
    if (!ladder.length) {
      delete s[t];
      continue;
    }
    if (!cur) {
      const d = defaultState(t, p, s);
      if (d) s[t] = d;
    } else if (!ladder.includes(cur.exerciseId)) {
      // Gear or joints changed since: fall back to the closest rung still allowed.
      s[t] = defaultState(t, p, s);
    }
  }
  return s;
}
