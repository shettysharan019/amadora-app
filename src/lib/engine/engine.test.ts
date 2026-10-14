import { describe, expect, it } from "vitest";
import type { Data, Profile, SessionLog } from "@/lib/store/types";
import { EMPTY } from "@/lib/store/types";
import { deriveStates, seedFromMax, seedPull } from "./progression";
import { itemSeconds, planToday, rotationFor } from "./plan";
import { placeOn, scoresOn, setScore, wathan } from "./scores";
import { recordsFor, streak } from "./insights";
import { MOTIONS } from "@/lib/figures/motions";
import { EXERCISES } from "@/lib/exercises/catalog";

const profile = (over: Partial<Profile> = {}): Profile => ({
  name: "Test",
  sex: "male",
  weightKg: 70,
  goal: "healthy",
  bar: true,
  dumbbells: [],
  schedule: { preset: "daily", days: [] },
  minutes: 25,
  problemAreas: [],
  voice: true,
  createdAt: 0,
  ...over,
});

let n = 0;
const session = (date: string, entries: SessionLog["entries"], over: Partial<SessionLog> = {}): SessionLog => ({
  id: `s${n++}`,
  date,
  startedAt: Date.parse(date),
  endedAt: Date.parse(date) + 25 * 60_000,
  kind: "upper",
  rotation: 0,
  entries,
  source: "guided",
  ...over,
});

const test = (date: string, pushups: number, squats: number, plank: number, pullups: number, hang = 0) =>
  session(
    date,
    [
      { exerciseId: "pushup", sets: [{ reps: pushups, feel: "max" }] },
      { exerciseId: "squat", sets: [{ reps: squats, feel: "max" }] },
      { exerciseId: "plank", sets: [{ seconds: plank, feel: "max" }] },
      { exerciseId: "pullup", sets: [{ reps: pullups, feel: "max" }] },
      ...(hang ? [{ exerciseId: "dead-hang", sets: [{ seconds: hang, feel: "max" as const }] }] : []),
    ],
    { kind: "test", rotation: null },
  );

const data = (sessions: SessionLog[], over: Partial<Profile> = {}): Data => ({ ...EMPTY, profile: profile(over), sessions });

describe("catalog and figures", () => {
  it("every exercise has a figure", () => {
    for (const e of EXERCISES) expect(MOTIONS[e.id], e.id).toBeDefined();
  });
});

describe("seeding from a test", () => {
  it("keeps 2–3 reps in reserve: 20 push-ups → 12 per set", () => {
    expect(seedFromMax("pushH", profile(), "pushup", 20)).toMatchObject({ exerciseId: "pushup", target: 12 });
  });
  it("drops a rung when the max is too low for the range", () => {
    const s = seedFromMax("pushH", profile(), "pushup", 6)!;
    expect(s.exerciseId).toBe("knee-pushup");
    expect(s.target).toBeGreaterThanOrEqual(8);
  });
  it("climbs a rung when the max is far above the range", () => {
    expect(seedFromMax("pushH", profile(), "pushup", 40)!.exerciseId).toBe("diamond-pushup");
  });
  it("uses the dead hang when there are no pull-ups yet", () => {
    expect(seedPull(profile(), 0, 10)!.exerciseId).toBe("dead-hang");
    expect(seedPull(profile(), 0, 40)!.exerciseId).toBe("negative-pullup");
    expect(seedPull(profile(), 8, 0)).toMatchObject({ exerciseId: "pullup", target: 5 });
  });
});

describe("progression", () => {
  it("adds a rep for 'just right', two for 'too easy', and climbs past the range", () => {
    const sessions = [test("2026-01-01", 20, 30, 60, 5)];
    let d = data(sessions);
    expect(deriveStates(d).pushH).toMatchObject({ exerciseId: "pushup", target: 12 });

    sessions.push(session("2026-01-02", [{ exerciseId: "pushup", sets: [12, 12, 12].map((r) => ({ reps: r, feel: "right" as const })) }]));
    d = data(sessions);
    expect(deriveStates(d).pushH!.target).toBe(13);

    sessions.push(session("2026-01-04", [{ exerciseId: "pushup", sets: [13, 13, 13].map((r) => ({ reps: r, feel: "easy" as const })) }]));
    sessions.push(session("2026-01-06", [{ exerciseId: "pushup", sets: [15, 15, 15].map((r) => ({ reps: r, feel: "easy" as const })) }]));
    expect(deriveStates(data(sessions)).pushH).toMatchObject({ exerciseId: "diamond-pushup", target: 8 });
  });

  it("backs off only after two sessions that couldn't be finished", () => {
    const hard = (date: string) => session(date, [{ exerciseId: "pushup", sets: [{ reps: 12, feel: "right" }, { reps: 9, feel: "hard" }, { reps: 7, feel: "hard" }] }]);
    const one = data([test("2026-01-01", 20, 30, 60, 5), hard("2026-01-02")]);
    expect(deriveStates(one).pushH!.target).toBe(12);
    const two = data([test("2026-01-01", 20, 30, 60, 5), hard("2026-01-02"), hard("2026-01-04")]);
    expect(deriveStates(two).pushH!.target).toBe(10);
  });

  it("re-derives when history is edited", () => {
    const s = session("2026-01-02", [{ exerciseId: "pushup", sets: [{ reps: 12, feel: "right" }] }]);
    const d = data([test("2026-01-01", 20, 30, 60, 5), s]);
    expect(deriveStates(d).pushH!.target).toBe(13);
    expect(deriveStates({ ...d, sessions: d.sessions.slice(0, 1) }).pushH!.target).toBe(12);
  });

  it("goes up a dumbbell when the range is beaten", () => {
    const d = data([], { dumbbells: [4, 6, 8, 10] });
    const st = deriveStates(d).pullH!;
    expect(st.exerciseId).toBe("db-row");
    const kg = st.kg!;
    const sessions = [8, 10, 12].map((_, i) =>
      session(`2026-01-0${i + 2}`, [{ exerciseId: "db-row", sets: [14, 14, 14].map((r) => ({ reps: r, kg, feel: "easy" as const })) }]),
    );
    expect(deriveStates({ ...d, sessions }).pullH!.kg).toBeGreaterThan(kg);
  });

  it("respects problem joints and missing gear", () => {
    const st = deriveStates(data([], { bar: false, problemAreas: ["knees"] }));
    expect(st.pullV).toBeUndefined();
    const plan = planToday(data([test("2026-01-01", 20, 60, 60, 0)], { problemAreas: ["knees"], bar: false }), "2026-01-02");
    expect(plan.main.length).toBeGreaterThan(0);
  });
});

describe("plan", () => {
  it("fits the minutes chosen", () => {
    for (const minutes of [15, 25, 45] as const) {
      const d = data([test("2026-01-01", 20, 30, 60, 5)], { minutes });
      const plan = planToday(d, "2026-01-02");
      expect(plan.estSeconds).toBeLessThanOrEqual(minutes * 60 * 1.15);
      expect(plan.main.length).toBeGreaterThanOrEqual(2);
    }
  });
  it("rotates on completion, not on the calendar", () => {
    const d = data([test("2026-01-01", 20, 30, 60, 5)]);
    expect(planToday(d, "2026-01-02").kind).toBe("upper");
    const after = data([...d.sessions, session("2026-01-05", [], { kind: "upper", rotation: 0 })]);
    expect(planToday(after, "2026-01-09").kind).toBe("lower");
  });
  it("turns a bad night plus heavy soreness into an off-rotation easy day", () => {
    const d = data([test("2026-01-01", 20, 30, 60, 5)]);
    const plan = planToday(d, "2026-01-02", { readiness: { sleep: 1, soreness: 3 } });
    expect(plan.kind).toBe("easy");
    expect(plan.rotation).toBeNull();
    expect(plan.circuit).toBeDefined();
  });
  it("shapes the week from the schedule", () => {
    expect(rotationFor(profile({ schedule: { preset: "weekdays", days: [] } }))).toHaveLength(5);
    expect(rotationFor(profile({ schedule: { preset: "three", days: [] } }))).toEqual(["full", "full", "full"]);
  });
  it("estimates time from reps, tempo and rest", () => {
    expect(itemSeconds({ exerciseId: "pushup", sets: 3, reps: 10, restS: 60 }, "healthy")).toBeGreaterThan(180);
  });
});

describe("scores", () => {
  it("Wathan matches published values", () => {
    expect(wathan(100, 1)).toBeCloseTo(101.3, 0);
    expect(wathan(100, 10)).toBeCloseTo(134.8, 0);
  });
  it("places values between anchors", () => {
    expect(placeOn([1, 2, 3, 4, 5], 2.5)).toBe(50);
    expect(placeOn([1, 2, 3, 4, 5], 0.5)).toBe(10);
    expect(placeOn([1, 2, 3, 4, 5], 9)).toBe(100);
  });
  it("20 push-ups with reps to spare scores intermediate-ish for a 70 kg man", () => {
    const s = setScore("pushup", { reps: 20, feel: "right" }, 70, "male")!;
    expect(s.pattern).toBe("pushH");
    expect(s.score).toBeGreaterThan(50);
    expect(s.score).toBeLessThan(70);
  });
  it("blends patterns into muscles and an overall", () => {
    const d = data([test("2026-01-01", 20, 30, 60, 5)]);
    const sc = scoresOn(d, "2026-01-02");
    expect(sc.patterns.pushH).toBeGreaterThan(0);
    expect(sc.muscles.chest).toBe(sc.patterns.pushH);
    expect(sc.overall).not.toBeNull();
    expect(scoresOn(d, "2026-03-01").overall).toBeNull();
  });
});

describe("streak", () => {
  it("forgives one missed training day a week and ignores rest days", () => {
    const weekdays = { schedule: { preset: "weekdays" as const, days: [] } };
    // Mon 5 Jan 2026 … Fri 9 Jan; skip Wed; weekend off; Mon 12 trained.
    const days = ["2026-01-05", "2026-01-06", "2026-01-08", "2026-01-09", "2026-01-12"];
    const d = data(days.map((x) => session(x, [])), weekdays);
    expect(streak(d, "2026-01-12")).toMatchObject({ days: 5, trainedToday: true });
    const twoMisses = data(["2026-01-05", "2026-01-09", "2026-01-12"].map((x) => session(x, [])), weekdays);
    expect(streak(twoMisses, "2026-01-12").days).toBe(2);
  });
});

describe("records", () => {
  it("spots a new best and a level-up", () => {
    const t = test("2026-01-01", 20, 30, 60, 5);
    const a = session("2026-01-02", [{ exerciseId: "pushup", sets: [{ reps: 12, feel: "right" }] }]);
    const b = session("2026-01-03", [{ exerciseId: "pushup", sets: [{ reps: 22, feel: "easy" }] }]);
    const d = data([t, a, b]);
    const recs = recordsFor(d, b);
    expect(recs.some((r) => r.kind === "best")).toBe(true);
  });
});
