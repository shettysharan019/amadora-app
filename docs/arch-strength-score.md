# Amadora — Strength score

A 0–100 score per movement, per muscle, per region and overall, built from published methods
where they exist and labelled estimates where they don't. It's for tracking your own trend; it is
not a lab measurement.

> Related: [arch-training-engine.md](./arch-training-engine.md) · code: `src/lib/engine/scores.ts`

---

## 1. The shape

```
set (reps, feel, kg) ──load = share of body weight + dumbbells──▶ reps to failure = reps + RIR(feel)
     ──Wathan──▶ estimated 1RM ──÷ body weight──▶ placed on population standards ──▶ pattern score
pattern scores ──muscle weights──▶ muscle scores ──▶ body map
               ──average──▶ upper / lower / core ──0.4/0.4/0.2──▶ overall
best set in the last 42 days counts
```

## 2. The steps and their sources

| Step | Method | Source |
| --- | --- | --- |
| Reps in reserve | Too easy = 4, Just right = 2, Couldn't finish / max = 0 | RIR-based RPE: Zourdos et al. 2016, *J Strength Cond Res* |
| One-rep max | 1RM = 100·w / (48.8 + 53.8·e^(−0.075·reps)), reps capped at 20 | Wathan 1994; most accurate of seven equations in LeSuer et al. 1997 |
| Push-up loads | Knee 49%, incline 41%, full 64%, decline 72% of body weight | Ebben et al. 2011, *J Strength Cond Res* (force-plate study) |
| Pull-up / chin-up load | 95% of body weight | Body minus hands and forearms (segment data, Winter 2009) |
| Squat load | 88% of body weight | Body minus shanks and feet (Winter 2009) |
| Core | Plank-equivalent seconds; anchors 20/45/75/120/180 s | Plank and McGill endurance norms, rounded |
| Calves | Single-leg heel-rise reps; anchors 5/15/25/35/45 | Hébert-Losier et al. 2009 review of heel-rise norms |
| Standards | e1RM ÷ body weight at 20/40/60/80/100 | Conventional barbell strength standards (beginner → elite), by sex |

## 3. Standards used (e1RM ÷ body weight)

| Pattern (matching lift) | Men 20/40/60/80/100 | Women |
| --- | --- | --- |
| Push (bench press) | 0.5 · 0.75 · 1.0 · 1.5 · 2.0 | 0.25 · 0.5 · 0.75 · 1.0 · 1.4 |
| Overhead (press) | 0.35 · 0.55 · 0.75 · 1.0 · 1.35 | 0.2 · 0.35 · 0.5 · 0.7 · 0.9 |
| Pull-up (body + added) | 0.8 · 1.05 · 1.25 · 1.5 · 1.8 | 0.55 · 0.8 · 1.0 · 1.2 · 1.45 |
| Row | 0.35 · 0.6 · 0.85 · 1.15 · 1.5 | 0.2 · 0.4 · 0.6 · 0.8 · 1.05 |
| Squat | 0.75 · 1.25 · 1.5 · 2.25 · 2.75 | 0.5 · 0.75 · 1.25 · 1.5 · 2.0 |
| Hinge (deadlift × 0.8) | 0.8 · 1.2 · 1.6 · 2.0 · 2.4 | 0.4 · 0.8 · 1.0 · 1.4 · 2.0 |

"Rather not say" uses the average of the two columns. Hinge standards are scaled ×0.8 because home
hinge work never tests a full deadlift.

## 4. What's estimated (the honest part)

- **Body-weight loads without a force-plate study** — pike push-ups, rows under a table or a door
  frame, split squats, pistols, single-leg bridges and hip thrusts — are estimates from body
  geometry, set so a person's score climbs smoothly as they move up a ladder. They're in
  `catalog.ts` as `load`.
- **The very first rungs** (dead hang, scapular pull-ups, supermans) can't produce a 1RM, so they
  give small capped scores. A score shows from day one, but only real pulls and rows push it up.
- **Muscle scores are blends of movement scores**, weighted by which movements train them
  (`MUSCLE_PATTERNS`). They show balance, not muscle size. The body map can't know how big a
  muscle is.
- **Reps over 20 cap the estimate**, so piling on easy reps never inflates it; a harder rung does.

## 5. Changing it

Change a load in `catalog.ts` or an anchor in `scores.ts`, then run the tests: `engine.test.ts`
pins Wathan against published values and checks that 20 push-ups score as low intermediate for a
70 kg man.
