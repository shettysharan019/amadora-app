# Amadora — Training engine

How a day's workout is chosen, how it runs, and how it gets harder. The goal it serves:
consistent, balanced training that never goes to the limit — every set ends with 2–3 good reps
left.

> Related: [arch-strength-score.md](./arch-strength-score.md) · [arch-figures.md](./arch-figures.md) ·
> [arch-data.md](./arch-data.md)

---

## 1. The shape

```
profile + sessions ──▶ deriveStates()  each track: { exercise rung, target reps/seconds, kg? }
                   ──▶ nextRotation()  which slot of the week's rotation is due
readiness (sleep, soreness) + minutes today
                   ──▶ planToday()     warm-up · main block (or circuit) · cool-down, sized to fit
                   ──▶ stepsFor()      every set, in order ──▶ /workout player
feedback per set  (Too easy / Just right / Couldn't finish + reps done)
                   ──▶ finish()        SessionLog saved ──▶ next deriveStates() moves the targets
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Exercises, ladders, muscles, joint stress | `src/lib/exercises/catalog.ts` |
| Ranges, rest, sets, tempo, gear and joint filters | `src/lib/engine/rx.ts` |
| Test seeding and progression replay | `src/lib/engine/progression.ts` |
| Rotation, slots, time fitting, readiness | `src/lib/engine/plan.ts` |
| Streak, records, recap, muscle load | `src/lib/engine/insights.ts` |
| Steps, swaps, saving a session | `src/lib/workout/active.ts` |
| The player | `src/app/workout/page.tsx` |

## 3. How it behaves

**Tracks and ladders.** Each movement (push, overhead push, pull-up, row, squat, hinge, core, side
core, calves, biceps, triceps) has a ladder from easiest to hardest — wall push-up → … → archer
push-up. Someone with dumbbells climbs dumbbell ladders for overhead push, row, hinge and triceps,
where body weight alone scales poorly. Exercises needing missing gear, or loading a joint the
person flagged, are filtered out of every ladder.

**The strength check.** Push-ups, squats, a plank and (with a bar) pull-ups, each to the last good
rep. A track starts at ~60% of that max per set. Too few reps for the range drops a rung, using
Wathan's equation to convert (6 full push-ups ≈ 17 knee push-ups → 10 per set). No pull-ups yet?
The dead hang decides between hangs, scapular pulls and negatives. Repeated every six weeks.

**Progression (double progression).** After each session, per track:
- mostly "Too easy" → target +2 (holds +10 s); all sets hit and "Just right" → +1 (+5 s);
- did clearly more than asked → target meets what they did;
- "Couldn't finish" **two sessions running** → target −2. One bad day changes nothing;
- above the range → next rung at the bottom of its range, or the next dumbbell up;
- below the range → previous rung near its top.

Everything is replayed from history, so editing or deleting a workout re-derives correctly.

**The week.** A rotation advances when a session is *completed*, not by the calendar, so a missed
day never skips a workout. By schedule and goal:

| Schedule | Healthy | Muscle | Conditioning |
| --- | --- | --- | --- |
| Every day | U L easy U L easy recovery | U L easy U L full recovery | U L cond U L cond recovery |
| Weekdays | U L easy U L | U L full U L | full cond full cond full |
| 4 days | U L U L | same | same |
| 3 days | full A, full B alternating | same | same |

**Sizing.** Warm-up (3–4 × 30 s) and cool-down (2–3 × 40 s) first, then strength slots in
priority order until the minutes run out; at least two slots, trimming sets before dropping one.
Time per item comes from the figure's tempo, reps, rest and setup.

**Readiness.** A rough night *or* heavy soreness: one set fewer everywhere. Both: an easy day
instead, off-rotation, so tomorrow still brings the session that was due.

**"This hurts".** Swaps to the next easier rung of the same track for the rest of the workout,
benches the exercise for 7 days, then Today asks "Bring it back?". With no easier rung, the
exercise is skipped.

**Streak.** Scheduled days kept, counted back from today. Rest days never break it, and one
missed training day per Monday–Sunday week is forgiven.

## 4. Extending it

- **A new exercise:** add it to `catalog.ts` (with `load` if it should score), give it a figure in
  `motions.ts` (`npm run figures -- <id>` to check), and slot it into a ladder.
- **A new goal or schedule:** extend `rotationFor` and the copy in `src/lib/copy.ts`; add a test in
  `engine.test.ts` that the plan still fits the minutes.
- **Changing how hard things are:** `rx.ts` holds every range, rest and set count.
