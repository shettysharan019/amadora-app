/**
 * Everything the app says about the past: training load per muscle, the forgiving streak,
 * personal records and the weekly recap. All derived from the session log on demand.
 */
import { MUSCLES, exercise, type Muscle } from "@/lib/exercises/catalog";
import { addDays, daysBetween, weekStart, weekday } from "@/lib/dates";
import type { Data, SessionLog } from "@/lib/store/types";
import { deriveStates, type States } from "./progression";
import { isTrainingDay, trainingDays } from "./plan";
import { scoresOn } from "./scores";

/** Hard sets per muscle over the last week, with older sets fading (half-life ≈ 2 days). */
export function muscleLoad(data: Data, today: string): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const s of data.sessions) {
    const age = daysBetween(s.date, today);
    if (age < 0 || age > 7) continue;
    const fade = Math.exp(-age / 3);
    for (const e of s.entries) {
      const ex = exercise(e.exerciseId);
      if (ex.role === "warmup" || ex.role === "cooldown") continue;
      const sets = e.sets.length * (e.circuit ? 0.5 : 1);
      for (const [m, w] of Object.entries(ex.muscles) as [Muscle, number][]) out[m] += sets * w * fade;
    }
  }
  return out;
}

/** 0 fresh … 1 worked hard; ~8 recent hard sets is "a lot". */
export const loadLevel = (sets: number) => Math.min(1, sets / 8);

export type Streak = { days: number; skipUsedThisWeek: boolean; trainedToday: boolean };

/**
 * Scheduled days kept, counted back from today. Rest days never break it, and one missed
 * training day per week (Monday–Sunday) is forgiven. Today only counts once it's done.
 */
export function streak(data: Data, today: string): Streak {
  const p = data.profile;
  const trained = new Set(data.sessions.map((s) => s.date));
  const trainedToday = trained.has(today);
  if (!p) return { days: 0, skipUsedThisWeek: false, trainedToday };
  const start = data.sessions.reduce((min, s) => (s.date < min ? s.date : min), today);
  const used = new Set<string>();
  let days = trainedToday ? 1 : 0;
  for (let d = addDays(today, -1); d >= start; d = addDays(d, -1)) {
    if (trained.has(d)) days++;
    else if (isTrainingDay(p, d)) {
      const wk = weekStart(d);
      if (used.has(wk)) break;
      used.add(wk);
    }
  }
  return { days, skipUsedThisWeek: used.has(weekStart(today)), trainedToday };
}

export type Record_ = { kind: "best" | "level"; exerciseId: string; text: string };

const best = (s: SessionLog["entries"][number]) => Math.max(0, ...s.sets.map((x) => (x.kg ? x.kg * 100 : 0) + (x.reps ?? x.seconds ?? 0)));

/** New bests and level-ups a just-finished session earned. */
export function recordsFor(data: Data, session: SessionLog): Record_[] {
  // A strength check sets starting points; calling those "unlocked" would be noise.
  if (session.kind === "test") return [];
  const out: Record_[] = [];
  const earlier = data.sessions.filter((s) => s.id !== session.id && (s.date < session.date || (s.date === session.date && s.startedAt < session.startedAt)));
  for (const e of session.entries) {
    const ex = exercise(e.exerciseId);
    if (ex.role !== "strength" || e.circuit) continue;
    const previous = earlier.flatMap((s) => s.entries.filter((x) => x.exerciseId === e.exerciseId && !x.circuit));
    if (!previous.length) continue;
    const before = Math.max(...previous.map(best));
    const now = best(e);
    if (now > before) {
      const top = e.sets.reduce((a, b) => (best({ ...e, sets: [b] }) > best({ ...e, sets: [a] }) ? b : a));
      const what = top.seconds ? `${top.seconds} s` : `${top.reps} ${ex.perSide ? "each side" : "reps"}${top.kg ? ` at ${top.kg} kg` : ""}`;
      out.push({ kind: "best", exerciseId: e.exerciseId, text: `${ex.name}: ${what}` });
    }
  }
  const beforeStates = deriveStates({ ...data, sessions: earlier });
  const afterStates = deriveStates({ ...data, sessions: [...earlier, session] });
  for (const [track, st] of Object.entries(afterStates) as [keyof States, NonNullable<States[keyof States]>][]) {
    const prev = beforeStates[track];
    if (prev && prev.exerciseId !== st.exerciseId) {
      out.push({ kind: "level", exerciseId: st.exerciseId, text: `Unlocked ${exercise(st.exerciseId).name}` });
    } else if (prev && st.kg !== undefined && prev.kg !== undefined && st.kg > prev.kg) {
      out.push({ kind: "level", exerciseId: st.exerciseId, text: `${exercise(st.exerciseId).name}: up to ${st.kg} kg` });
    }
  }
  return out;
}

export type Recap = {
  weekStart: string;
  sessions: number;
  planned: number;
  sets: number;
  reps: number;
  minutes: number;
  scoreChange: number | null;
  overall: number | null;
  neglected: Muscle | null;
};

/** The Monday–Sunday week starting `start`. */
export function recap(data: Data, start: string): Recap {
  const end = addDays(start, 6);
  const p = data.profile;
  const week = data.sessions.filter((s) => s.date >= start && s.date <= end);
  let sets = 0;
  let reps = 0;
  let seconds = 0;
  const perMuscle = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const s of week) {
    seconds += Math.max(0, (s.endedAt - s.startedAt) / 1000);
    for (const e of s.entries) {
      const ex = exercise(e.exerciseId);
      if (ex.role === "warmup" || ex.role === "cooldown") continue;
      sets += e.sets.length;
      reps += e.sets.reduce((a, x) => a + (x.reps ?? 0) * (ex.perSide ? 2 : 1), 0);
      for (const [m, w] of Object.entries(ex.muscles) as [Muscle, number][]) perMuscle[m] += e.sets.length * w;
    }
  }
  const planned = p ? Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => trainingDays(p).includes(weekday(d))).length : 0;
  const now = scoresOn(data, end).overall;
  const before = scoresOn(data, addDays(start, -1)).overall;
  const trainedMuscles = MUSCLES.filter((m) => m !== "forearms");
  const neglected = week.length ? trainedMuscles.reduce((a, b) => (perMuscle[b] < perMuscle[a] ? b : a)) : null;
  return {
    weekStart: start,
    sessions: new Set(week.map((s) => s.date)).size,
    planned,
    sets,
    reps,
    minutes: Math.round(seconds / 60),
    scoreChange: now !== null && before !== null ? now - before : null,
    overall: now,
    neglected,
  };
}

/** Sessions per week for the last `weeks` weeks, oldest first. */
export function weeklyCounts(data: Data, today: string, weeks: number) {
  const thisWeek = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisWeek, -7 * (weeks - 1 - i));
    const end = addDays(start, 6);
    const ss = data.sessions.filter((s) => s.date >= start && s.date <= end);
    const volume = ss.reduce((a, s) => a + s.entries.reduce((b, e) => (exercise(e.exerciseId).role === "strength" ? b + e.sets.length : b), 0), 0);
    return { start, sessions: new Set(ss.map((s) => s.date)).size, volume };
  });
}

/** When the next 6-weekly strength check is due (or null if one has never been done). */
export function testDue(data: Data, today: string): { due: boolean; last: string | null } {
  const tests = data.sessions.filter((s) => s.kind === "test").map((s) => s.date).sort();
  const last = tests[tests.length - 1] ?? null;
  return { due: !last || daysBetween(last, today) >= 42, last };
}
