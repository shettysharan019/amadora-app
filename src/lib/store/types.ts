/**
 * Everything Amadora keeps about a person. It lives on the phone (IndexedDB) and travels as one
 * snapshot to the backup. Only facts are stored — what was planned, done and felt. Anything the
 * app can work out again (levels, scores, charts, the next plan) is derived, never saved.
 *
 * Adding a field: keep it optional, so older snapshots and backups still load.
 */
import type { Joint, Track } from "@/lib/exercises/catalog";

export type Sex = "male" | "female" | "unspecified";
export type Goal = "healthy" | "muscle" | "conditioning";
export type SchedulePreset = "daily" | "weekdays" | "four" | "three" | "custom";
export type Minutes = 15 | 25 | 45;

export type Profile = {
  name: string;
  sex: Sex;
  birthYear?: number;
  heightCm?: number;
  weightKg: number;
  goal: Goal;
  /** Gear beyond the floor, a chair, a wall and a table. */
  bar: boolean;
  /** The dumbbell weights available, in kg, ascending. Empty when none. */
  dumbbells: number[];
  schedule: { preset: SchedulePreset; days: number[] };
  minutes: Minutes;
  problemAreas: Joint[];
  voice: boolean;
  createdAt: number;
};

/** How a set felt. `max` is a test set taken to the last good rep. */
export type Feel = "easy" | "right" | "hard" | "max";

export type SetLog = { reps?: number; seconds?: number; kg?: number; feel: Feel };

export type EntryLog = {
  exerciseId: string;
  sets: SetLog[];
  /** The planned exercise this replaced after "This hurts". */
  swappedFrom?: string;
  /** What the plan asked for, so progression can tell "did more" from "did less". */
  target?: { reps?: number; seconds?: number; kg?: number };
  /** Done as timed circuit work (easy and conditioning days); never moves a progression. */
  circuit?: boolean;
};

export type SessionKind = "upper" | "lower" | "full" | "easy" | "conditioning" | "recovery" | "test";

export type Readiness = { sleep: 1 | 2 | 3; soreness: 1 | 2 | 3 };

export type SessionLog = {
  id: string;
  /** The day it counts for, `YYYY-MM-DD` on the phone's calendar. */
  date: string;
  startedAt: number;
  endedAt: number;
  kind: SessionKind;
  /** Position in the weekly rotation this session fulfilled; null for an off-rotation easy day. */
  rotation: number | null;
  /** Full-body A/B alternates; upper/lower ignore it. */
  variant?: "A" | "B";
  readiness?: Readiness;
  entries: EntryLog[];
  source: "guided" | "manual";
  /** Warm-up and cool-down were done (not skipped). */
  warmup?: boolean;
  cooldown?: boolean;
};

export type WeightEntry = { date: string; kg: number };

/** An exercise benched after "This hurts": out until `until`, then asked about. */
export type Avoid = { until: string; track?: Track };

export type Meta = {
  /** The Google account this phone's data belongs to, once signed in. */
  ownerId?: string;
  ownerEmail?: string;
  lastBackupAt?: number;
  /** A reminder the person chose; mirrored on the server so the push can be sent. */
  reminder?: { time: string; enabled: boolean };
  /** Weekly recaps already shown, by week start. */
  recapsSeen?: string[];
  /** Skipped the sign-in on setup; Settings offers it again. */
  skippedSignIn?: boolean;
};

export type Data = {
  version: 1;
  profile?: Profile;
  sessions: SessionLog[];
  weights: WeightEntry[];
  avoid: Record<string, Avoid>;
  meta: Meta;
};

export const EMPTY: Data = { version: 1, sessions: [], weights: [], avoid: {}, meta: {} };
