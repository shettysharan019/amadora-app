import { describe, expect, it } from "vitest";
import { summaryDue, toSummary, type SummaryRow } from "./summary";

const IST = "Asia/Kolkata";
const at = (iso: string) => Date.parse(iso);

const empty: SummaryRow = {
  last_payload_at: null, sleep_start: null, sleep_end: null, asleep_s: null, deep_s: null, rem_s: null,
  rhr: null, rhr_at: null, rhr_avg28: null, s_id: null, s_kind: null, s_day: null, s_start: null, s_end: null, hr_avg: null, hr_max: null,
};

describe("toSummary", () => {
  it("gives nulls, never made-up numbers, when nothing has arrived", () => {
    expect(toSummary(empty)).toEqual({ lastPayloadAt: null, sleep: null, restingHr: null, lastSession: null });
  });

  it("maps Postgres numerics (strings) and timestamps", () => {
    const s = toSummary({
      ...empty,
      last_payload_at: "2026-12-08T01:32:00Z",
      sleep_start: "2026-12-07T17:40:00Z", sleep_end: "2026-12-08T01:10:00Z", asleep_s: "25800", deep_s: "4500", rem_s: null,
      rhr: "57.6", rhr_at: new Date("2026-12-08T00:30:00Z"), rhr_avg28: "59.2",
      s_id: "abc", s_kind: "upper", s_day: "2026-12-07", s_start: "2026-12-07T01:35:00Z", s_end: "2026-12-07T02:15:00Z", hr_avg: "128.4", hr_max: 161,
    });
    expect(s).toEqual({
      lastPayloadAt: at("2026-12-08T01:32:00Z"),
      sleep: { asleepMin: 430, deepMin: 75, remMin: null, start: at("2026-12-07T17:40:00Z"), end: at("2026-12-08T01:10:00Z") },
      restingHr: { bpm: 58, at: at("2026-12-08T00:30:00Z"), avg28d: 59 },
      lastSession: { id: "abc", kind: "upper", day: "2026-12-07", minutes: 40, avgBpm: 128, maxBpm: 161 },
    });
  });

  it("keeps a workout with no heart rate in its window, without inventing one", () => {
    const s = toSummary({ ...empty, s_id: "x", s_kind: "full", s_day: "2026-12-08", s_start: "2026-12-08T01:00:00Z", s_end: "2026-12-08T01:30:00Z" });
    expect(s.lastSession).toMatchObject({ minutes: 30, avgBpm: null, maxBpm: null });
  });
});

describe("summaryDue (once a day, after 07:15 on the phone's clock)", () => {
  it("is due the first time", () => {
    expect(summaryDue(null, at("2026-12-08T00:00:00Z"), IST)).toBe(true);
  });
  it("waits until 07:15 before replacing yesterday's card", () => {
    const yesterday = at("2026-12-07T15:00:00Z"); // 20:30 IST
    expect(summaryDue(yesterday, at("2026-12-08T01:40:00Z"), IST)).toBe(false); // 07:10 IST
    expect(summaryDue(yesterday, at("2026-12-08T01:46:00Z"), IST)).toBe(true); // 07:16 IST
  });
  it("asks once more if the last check was before 07:15 today, then not again", () => {
    expect(summaryDue(at("2026-12-08T00:30:00Z"), at("2026-12-08T03:00:00Z"), IST)).toBe(true); // 06:00 → 08:30
    expect(summaryDue(at("2026-12-08T02:00:00Z"), at("2026-12-08T12:00:00Z"), IST)).toBe(false); // 07:30 → 17:30
  });
});
