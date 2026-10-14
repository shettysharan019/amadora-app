/**
 * One format for everything that leaves the phone: the export file and the daily backup.
 * A snapshot is the whole `Data` as JSON (gzipped for the backup). Importing merges by id,
 * so bringing the same file in twice changes nothing.
 */
import { z } from "zod";
import type { Data } from "./types";

export const SNAPSHOT_APP = "amadora";
export const SNAPSHOT_VERSION = 1;

const setSchema = z.object({
  reps: z.number().optional(),
  seconds: z.number().optional(),
  kg: z.number().optional(),
  feel: z.enum(["easy", "right", "hard", "max"]),
});

const sessionSchema = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startedAt: z.number(),
  endedAt: z.number(),
  kind: z.enum(["upper", "lower", "full", "easy", "conditioning", "recovery", "test"]),
  rotation: z.number().nullable(),
  variant: z.enum(["A", "B"]).optional(),
  readiness: z.object({ sleep: z.union([z.literal(1), z.literal(2), z.literal(3)]), soreness: z.union([z.literal(1), z.literal(2), z.literal(3)]) }).optional(),
  entries: z.array(
    z.object({
      exerciseId: z.string(),
      sets: z.array(setSchema),
      swappedFrom: z.string().optional(),
      target: z.object({ reps: z.number().optional(), seconds: z.number().optional(), kg: z.number().optional() }).optional(),
      circuit: z.boolean().optional(),
    }),
  ),
  source: z.enum(["guided", "manual"]),
  warmup: z.boolean().optional(),
  cooldown: z.boolean().optional(),
});

const profileSchema = z.object({
  name: z.string(),
  sex: z.enum(["male", "female", "unspecified"]),
  birthYear: z.number().optional(),
  heightCm: z.number().optional(),
  weightKg: z.number(),
  goal: z.enum(["healthy", "muscle", "conditioning"]),
  bar: z.boolean(),
  dumbbells: z.array(z.number()),
  schedule: z.object({ preset: z.enum(["daily", "weekdays", "four", "three", "custom"]), days: z.array(z.number()) }),
  minutes: z.union([z.literal(15), z.literal(25), z.literal(45)]),
  problemAreas: z.array(z.enum(["wrists", "shoulders", "lowerBack", "knees"])),
  voice: z.boolean(),
  createdAt: z.number(),
});

const dataSchema = z.object({
  version: z.literal(1),
  profile: profileSchema.optional(),
  sessions: z.array(sessionSchema),
  weights: z.array(z.object({ date: z.string(), kg: z.number() })),
  avoid: z.record(z.string(), z.object({ until: z.string(), track: z.string().optional() })),
  meta: z.record(z.string(), z.unknown()),
});

const fileSchema = z.object({ app: z.literal(SNAPSHOT_APP), version: z.number(), exportedAt: z.number(), data: dataSchema });

export function toSnapshot(data: Data): string {
  return JSON.stringify({ app: SNAPSHOT_APP, version: SNAPSHOT_VERSION, exportedAt: Date.now(), data });
}

/** Parses and checks a snapshot. Throws a sentence a person can act on. */
export function fromSnapshot(json: string): Data {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("That file isn't an Amadora export.");
  }
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) throw new Error("That file isn't an Amadora export, or it's from a newer version of the app.");
  return parsed.data.data as unknown as Data;
}

/** Brings `incoming` into `current` without duplicating anything already here. */
export function merge(current: Data, incoming: Data): Data {
  const sessions = new Map(current.sessions.map((s) => [s.id, s]));
  for (const s of incoming.sessions) if (!sessions.has(s.id)) sessions.set(s.id, s);
  const weights = new Map(current.weights.map((w) => [w.date, w]));
  for (const w of incoming.weights) if (!weights.has(w.date)) weights.set(w.date, w);
  return {
    version: 1,
    profile: current.profile ?? incoming.profile,
    sessions: [...sessions.values()],
    weights: [...weights.values()].sort((a, b) => a.date.localeCompare(b.date)),
    avoid: { ...incoming.avoid, ...current.avoid },
    meta: { ...incoming.meta, ...current.meta },
  };
}

/** Gzip in the browser (iOS 16.4+, every current Android). */
export async function gzip(text: string): Promise<Blob> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).blob();
}

export async function gunzip(blob: Blob): Promise<string> {
  const stream = blob.stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}
