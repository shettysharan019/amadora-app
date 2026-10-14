# Amadora — Exercise figures

Every exercise has an animated figure that moves at the prescribed tempo, so you can copy it rep
for rep. They're drawn from a small 2D skeleton, not image files: the whole set is a few
kilobytes, works offline and stays one consistent style.

> Related: [arch-training-engine.md](./arch-training-engine.md) (where tempo comes from) · [design-system.md](./design-system.md)

---

## 1. The shape

```
motions.ts: keyframes (Pose[]) + cycle [{ to, seconds }] + props + view
      │  sample(t, speed)      blend neighbouring keyframes, eased
      ▼
rig.ts: Pose ──joints()──▶ hip, shoulders, elbows, hands, knees, ankles, toes
        limb = bone angles (a) or an end target (t, two-bone IK) — planted hands/feet stay put
        pin  = shift the body so a contact point (a toe, a hand) stays fixed
      │
      ▼
draw.ts: strokes + head + props + dumbbells ──▶ <Figure> (live, requestAnimationFrame)
                                            └──▶ figureSvg() (contact sheet, icons)
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Skeleton, IK, blending, sampling | `src/lib/figures/rig.ts` |
| Every exercise's keyframes | `src/lib/figures/motions.ts` |
| Shapes for drawing | `src/lib/figures/draw.ts` |
| The animated component | `src/components/figure/figure.tsx` |
| Visual check | `scripts/render-figures.ts` → `npm run figures` |

## 3. How it behaves

- **Units:** the floor is y = 0, y points up, the figure stands ~95 tall (1 unit ≈ 1.85 cm) and
  faces +x in side view. Furniture is to scale: a chair seat 24, a table 40, a doorway bar 118.
- **Tempo:** a motion's cycle is its natural tempo; the muscle goal plays it 1.3× slower. Rep
  counting comes from the cycle — `count` lists which segments end a rep (alternating moves count
  twice per cycle).
- **Holds** breathe gently and the player shows a timer instead of a counter.
- **Style:** rounded strokes, far-side limbs at 38% opacity, and a thin background-coloured
  outline around near limbs (drawn before all near limbs, so it separates a limb from the body
  without ringing its own knee or elbow).
- **Reduced motion:** the figure holds the hardest position instead of moving.
- **Never re-rendered per frame:** React draws once; the loop writes coordinates into the SVG.

## 4. Adding or fixing a figure

1. Write the keyframes in `motions.ts`, starting from a helper (`stand`, `planted`, `plank`,
   `kneePlank`, `supine`, `split`, `hold`). Use IK targets (`T(x, y, bend)`) for anything touching
   the floor or furniture.
2. `npm run figures -- <id>` and open `.figures/sheet-1.png`. Check every keyframe: knees bend
   forward, nothing goes through the floor, contact points stay planted.
3. The test "every exercise has a figure" must pass.
