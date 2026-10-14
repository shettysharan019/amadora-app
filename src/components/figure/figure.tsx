"use client";

import { useEffect, useMemo, useRef } from "react";
import { MOTIONS } from "@/lib/figures/motions";
import { HALO, HEAD_R, dumbbellShapes, flip, frameAt, propShapes, viewBoxFor } from "@/lib/figures/draw";
import { cycleSeconds, type Stroke } from "@/lib/figures/rig";
import { cn } from "@/lib/cn";

type Props = {
  id: string;
  /** Animate (true) or hold a still frame. */
  playing?: boolean;
  /** Stretches the rep: 1.3 is a slower, muscle-building tempo. */
  speed?: number;
  /** Called with the running rep count each time the figure completes a rep. */
  onRep?: (count: number) => void;
  /** Where in the cycle a still figure stands (0–1). Defaults to the hardest point. */
  still?: number;
  /** The colour behind the figure, so the limb outlines match it. */
  halo?: string;
  className?: string;
  label?: string;
};

/**
 * The exercise figure. Rendered once by React, then a requestAnimationFrame loop writes the
 * joint positions straight into the SVG — a re-render 60 times a second would be wasteful.
 * Under reduced motion it holds the hardest position instead of moving.
 */
export function Figure({ id, playing = true, speed = 1, onRep, still, halo = "var(--c-surface)", className, label }: Props) {
  const motion = MOTIONS[id];
  const vb = useMemo(() => (motion ? viewBoxFor(motion) : { x: 0, y: -100, w: 100, h: 100 }), [motion]);
  const stillT = useMemo(() => {
    if (!motion) return 0;
    if (still !== undefined) return cycleSeconds(motion) * still;
    // The end of the first movement: the bottom of a squat, the top of a jack.
    return motion.cycle[0]?.s ?? 0;
  }, [motion, still]);
  const first = useMemo(() => (motion ? frameAt(motion, stillT) : null), [motion, stillT]);

  const svg = useRef<SVGSVGElement>(null);
  const onRepRef = useRef(onRep);
  useEffect(() => {
    onRepRef.current = onRep;
  }, [onRep]);

  useEffect(() => {
    if (!motion || !playing || !svg.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = svg.current;
    const inks: (SVGLineElement | undefined)[] = [];
    const halos: (SVGLineElement | undefined)[] = [];
    root.querySelectorAll<SVGLineElement>("line[data-ink]").forEach((el) => (inks[Number(el.dataset.ink)] = el));
    root.querySelectorAll<SVGLineElement>("line[data-halo]").forEach((el) => (halos[Number(el.dataset.halo)] = el));
    const head = root.querySelector<SVGCircleElement>("circle[data-head]");
    const bells = root.querySelectorAll<SVGElement>("[data-bell]");
    const counts = motion.count ?? [motion.cycle.length - 1];
    let raf = 0;
    let start = 0;
    let reps = 0;

    const tick = (now: number) => {
      if (!start) start = now;
      const t = (now - start) / 1000;
      const f = frameAt(motion, t, speed);
      f.strokes.forEach((s, i) => {
        const [x1, y1] = flip(s.from);
        const [x2, y2] = flip(s.to);
        for (const el of [inks[i], halos[i]]) {
          if (!el) continue;
          el.setAttribute("x1", `${x1}`);
          el.setAttribute("y1", `${y1}`);
          el.setAttribute("x2", `${x2}`);
          el.setAttribute("y2", `${y2}`);
        }
      });
      if (head) {
        const [hx, hy] = flip(f.head);
        head.setAttribute("cx", `${hx}`);
        head.setAttribute("cy", `${hy}`);
      }
      dumbbellShapes(f, motion).forEach(([, a], i) => {
        const el = bells[i];
        if (!el) return;
        for (const [k, v] of Object.entries(a)) el.setAttribute(k, `${v}`);
      });
      const done = f.cycleIndex * counts.length + counts.filter((c) => f.segment > c).length;
      if (done > reps) {
        reps = done;
        onRepRef.current?.(reps);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [motion, playing, speed]);

  if (!motion || !first) return null;
  const props = propShapes(motion, vb);
  const bells = dumbbellShapes(first, motion);

  return (
    <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className={cn("block h-auto w-full", className)} role="img" aria-label={label ?? "Exercise demonstration"}>
      {props.map(([tag, a], i) =>
        tag === "line" ? (
          <line key={i} {...(a as object)} stroke="var(--c-label-3)" strokeLinecap="round" />
        ) : tag === "rect" ? (
          <rect key={i} {...(a as object)} fill="var(--c-label-3)" opacity={0.75} />
        ) : null,
      )}
      {/* Far side and body, then every near-limb outline, then the near limbs: outlines part a
          limb from the body without cutting rings into its own knee or elbow. */}
      {first.strokes.map((s, i) => (s.layer === "near" ? null : <Ink key={i} i={i} s={s} />))}
      {first.strokes.map((s, i) => {
        if (s.layer !== "near") return null;
        const [x1, y1] = flip(s.from);
        const [x2, y2] = flip(s.to);
        return <line key={`h${i}`} data-halo={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={halo} strokeWidth={s.w + HALO * 2} strokeLinecap="round" />;
      })}
      {first.strokes.map((s, i) => (s.layer === "near" ? <Ink key={i} i={i} s={s} /> : null))}
      <circle data-head cx={flip(first.head)[0]} cy={flip(first.head)[1]} r={HEAD_R} fill="var(--c-figure)" />
      {bells.map(([tag, a], i) =>
        tag === "circle" ? (
          <circle key={i} data-bell {...(a as object)} fill="var(--c-accent)" stroke={halo} strokeWidth={HALO} />
        ) : (
          <rect key={i} data-bell {...(a as object)} fill="var(--c-accent)" stroke={halo} strokeWidth={HALO} />
        ),
      )}
    </svg>
  );
}

function Ink({ i, s }: { i: number; s: Stroke }) {
  const [x1, y1] = flip(s.from);
  const [x2, y2] = flip(s.to);
  return <line data-ink={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--c-figure)" strokeOpacity={s.layer === "far" ? 0.38 : 1} strokeWidth={s.w} strokeLinecap="round" />;
}
