"use client";

import { useState } from "react";
import { BACK, BODY_VIEWBOX, FRONT, SILHOUETTE } from "@/lib/body/shapes";
import { MUSCLE_NAMES, type Muscle } from "@/lib/exercises/catalog";
import { scoreLabel } from "@/lib/engine/scores";
import { loadLevel } from "@/lib/engine/insights";
import { cn } from "@/lib/cn";

export type BodyMode = "strength" | "load" | "worked";

const STEPS = ["var(--c-seq-1)", "var(--c-seq-2)", "var(--c-seq-3)", "var(--c-seq-4)", "var(--c-seq-5)"];
const STRENGTH_LEGEND = ["Starting", "Novice", "Intermediate", "Advanced", "Elite"];
const LOAD_LEGEND = ["Fresh", "Light", "Worked", "Hard", "Very hard"];
const WORKED_LEGEND = ["", "Helping", "", "Main", ""];

/** Five bins on the validated blue ramp: score bands, or recent hard sets. */
function bin(mode: BodyMode, v: number | undefined): number | null {
  if (v === undefined) return null;
  if (mode === "worked") return v >= 0.8 ? 3 : v > 0 ? 1 : null;
  if (mode === "strength") return Math.min(4, Math.floor(v / 20));
  const l = loadLevel(v);
  if (l < 0.05) return null;
  return Math.min(4, Math.floor(l * 5));
}

/**
 * Front and back of the body, each muscle shaded by its strength score (0–100) or by the
 * hard sets it's had this week. Muscles with nothing to show stay grey — never a guess.
 * Tap one for its name and value.
 */
export function BodyMap({ mode, values }: { mode: BodyMode; values: Partial<Record<Muscle, number>> }) {
  const [picked, setPicked] = useState<Muscle | null>(null);
  const legend = mode === "strength" ? STRENGTH_LEGEND : mode === "load" ? LOAD_LEGEND : WORKED_LEGEND;

  const side = (shapes: typeof FRONT, title: string) => (
    <figure className="flex-1">
      <svg viewBox={`0 0 ${BODY_VIEWBOX.w} ${BODY_VIEWBOX.h}`} className="h-auto w-full" role="group" aria-label={title}>
        {SILHOUETTE.map((d, i) => (
          <path key={i} d={d} fill="var(--c-fill)" />
        ))}
        {shapes.map((s, i) => {
          const b = bin(mode, values[s.muscle]);
          const on = picked === s.muscle;
          const v = values[s.muscle];
          return (
            <path
              key={i}
              d={s.d}
              fill={b === null ? "var(--c-fill-2)" : STEPS[b]}
              stroke={on ? "var(--c-label)" : "var(--c-surface)"}
              strokeWidth={on ? 2.5 : 1.5}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${MUSCLE_NAMES[s.muscle]}: ${v === undefined ? (mode === "worked" ? "not worked" : "no data yet") : mode === "strength" ? `${Math.round(v)}` : mode === "worked" ? (v >= 0.8 ? "main muscle" : "helping") : `${v.toFixed(1)} sets`}`}
              onClick={() => setPicked(on ? null : s.muscle)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setPicked(on ? null : s.muscle)}
            />
          );
        })}
      </svg>
      <figcaption className="mt-1 text-center text-footnote text-label-2">{title}</figcaption>
    </figure>
  );

  const v = picked ? values[picked] : undefined;
  return (
    <div>
      <div className="flex gap-2">
        {side(FRONT, "Front")}
        {side(BACK, "Back")}
      </div>
      <p className={cn("mt-3 min-h-11 rounded-[var(--radius-cell)] bg-fill px-3 py-2 text-subhead", !picked && "text-label-2")} aria-live="polite">
        {picked ? (
          <>
            <span className="font-semibold text-label">{MUSCLE_NAMES[picked]}</span>
            {" · "}
            {mode === "worked"
              ? v === undefined
                ? "Not worked by this exercise."
                : v >= 0.8
                  ? "Main muscle"
                  : "Helping muscle"
              : v === undefined
              ? "No data yet — train it and it fills in."
              : mode === "strength"
                ? `${Math.round(v)} / 100 · ${scoreLabel(v)}`
                : `${v.toFixed(1)} hard sets this week`}
          </>
        ) : (
          "Tap a muscle to see its number."
        )}
      </p>
      <ul className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="Legend">
        {legend.map((l, i) => l ? (
          <li key={l} className="flex items-center gap-1.5 text-caption text-label-2">
            <span className="size-3 rounded-[3px]" style={{ background: STEPS[i] }} aria-hidden />
            {l}
          </li>
        ) : null)}
        <li className="flex items-center gap-1.5 text-caption text-label-2">
          <span className="size-3 rounded-[3px] bg-fill-2" aria-hidden />
          {mode === "strength" ? "No data" : mode === "load" ? "Rested" : "Not worked"}
        </li>
      </ul>
    </div>
  );
}
