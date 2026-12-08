import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { toSnapshot } from "@/lib/store/snapshot";
import { EMPTY, type SessionLog } from "@/lib/store/types";
import { isHealthOwner, sessionRows, unpackSnapshot } from "./mirror";

const session = (over: Partial<SessionLog> = {}): SessionLog => ({
  id: "s1",
  date: "2026-12-08",
  startedAt: Date.parse("2026-12-08T07:05:00+05:30"),
  endedAt: Date.parse("2026-12-08T07:48:00+05:30"),
  kind: "upper",
  rotation: 0,
  readiness: { sleep: 3, soreness: 1 },
  entries: [{ exerciseId: "pushup", sets: [{ reps: 12, feel: "right" }], target: { reps: 12 } }],
  source: "guided",
  warmup: true,
  ...over,
});

describe("isHealthOwner", () => {
  it("matches the configured email, ignoring case and spaces", () => {
    expect(isHealthOwner("Owner@Example.com", " owner@example.com ")).toBe(true);
  });
  it("refuses anyone else, and everyone when no owner is configured", () => {
    expect(isHealthOwner("friend@example.com", "owner@example.com")).toBe(false);
    expect(isHealthOwner("owner@example.com", "")).toBe(false);
    expect(isHealthOwner(undefined, "owner@example.com")).toBe(false);
  });
});

describe("unpackSnapshot", () => {
  it("reads the gzipped snapshot the phone sends", () => {
    const data = { ...EMPTY, sessions: [session()] };
    const out = unpackSnapshot(gzipSync(toSnapshot(data)));
    expect(out?.sessions).toEqual(data.sessions);
  });
  it("returns null for anything that isn't a snapshot", () => {
    expect(unpackSnapshot(gzipSync('{"app":"other"}'))).toBeNull();
    expect(unpackSnapshot(Buffer.from([0x1f, 0x8b, 1, 2, 3]))).toBeNull();
  });
  it("refuses a body that inflates past the cap", () => {
    expect(unpackSnapshot(gzipSync(Buffer.alloc(65 * 1024 * 1024, 0x20)))).toBeNull();
  });
});

describe("sessionRows", () => {
  it("keeps the facts of each session and nothing derived", () => {
    const [row] = sessionRows("u1", [session()]);
    expect(row).toEqual({
      userId: "u1",
      id: "s1",
      day: "2026-12-08",
      startedAt: new Date("2026-12-08T01:35:00Z"),
      endedAt: new Date("2026-12-08T02:18:00Z"),
      kind: "upper",
      rotation: 0,
      variant: null,
      source: "guided",
      warmup: true,
      cooldown: null,
      readinessSleep: 3,
      readinessSoreness: 1,
      entries: session().entries,
    });
  });
  it("keeps a hand-logged session with no duration, and drops duplicates and impossible spans", () => {
    const at = Date.parse("2026-12-07T12:00:00+05:30");
    const rows = sessionRows("u1", [
      session({ id: "m", startedAt: at, endedAt: at, source: "manual" }),
      session({ id: "m" }),
      session({ id: "bad", endedAt: at - 1, startedAt: at }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(["m"]);
  });
});
