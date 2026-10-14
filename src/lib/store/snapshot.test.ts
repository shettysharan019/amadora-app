import { describe, expect, it } from "vitest";
import { fromSnapshot, gunzip, gzip, merge, toSnapshot } from "./snapshot";
import { EMPTY, type Data } from "./types";

const data: Data = {
  ...EMPTY,
  profile: {
    name: "Test",
    sex: "female",
    weightKg: 60,
    goal: "muscle",
    bar: false,
    dumbbells: [4, 6],
    schedule: { preset: "custom", days: [1, 4] },
    minutes: 45,
    problemAreas: ["knees"],
    voice: false,
    createdAt: 1,
  },
  sessions: [
    {
      id: "a",
      date: "2026-01-02",
      startedAt: 1,
      endedAt: 2,
      kind: "upper",
      rotation: 0,
      readiness: { sleep: 2, soreness: 1 },
      entries: [{ exerciseId: "db-row", sets: [{ reps: 10, kg: 6, feel: "right" }], target: { reps: 10, kg: 6 } }],
      source: "guided",
      warmup: false,
    },
  ],
  weights: [{ date: "2026-01-02", kg: 60 }],
  avoid: { "pike-pushup": { until: "2026-01-09", track: "pushV" } },
  meta: { ownerId: "u1", lastBackupAt: 5 },
};

describe("snapshot", () => {
  it("round-trips every field", () => {
    expect(fromSnapshot(toSnapshot(data))).toEqual(data);
  });
  it("round-trips through gzip, as the backup does", async () => {
    const z = await gzip(toSnapshot(data));
    expect(fromSnapshot(await gunzip(z))).toEqual(data);
  });
  it("refuses files that aren't exports, with a readable message", () => {
    expect(() => fromSnapshot("{}")).toThrow(/isn't an Amadora export/);
    expect(() => fromSnapshot("not json")).toThrow(/isn't an Amadora export/);
  });
  it("importing the same file twice changes nothing", () => {
    const once = merge(data, data);
    expect(once.sessions).toHaveLength(1);
    expect(merge(once, data)).toEqual(once);
  });
  it("adds sessions from another phone without touching this one's profile", () => {
    const other: Data = { ...data, profile: { ...data.profile!, name: "Other" }, sessions: [{ ...data.sessions[0], id: "b", date: "2026-01-03" }] };
    const m = merge(data, other);
    expect(m.sessions.map((s) => s.id).sort()).toEqual(["a", "b"]);
    expect(m.profile!.name).toBe("Test");
  });
});
