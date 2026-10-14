"use client";

import Link from "next/link";
import { exercise } from "@/lib/exercises/catalog";
import type { Plan, PlanItem } from "@/lib/engine/plan";
import { Figure } from "@/components/figure/figure";

/** "3 × 12", "3 × 30 s", "2 × 10 each side · 8 kg". */
export function rxText(it: { sets: number; reps?: number; seconds?: number; kg?: number; exerciseId: string }, circuitWork?: number) {
  const ex = exercise(it.exerciseId);
  if (circuitWork) return `${circuitWork} s of work`;
  const amount = it.seconds ? `${it.seconds} s` : `${it.reps}`;
  const side = ex.perSide ? " each side" : "";
  return `${it.sets > 1 ? `${it.sets} × ` : ""}${amount}${side}${it.kg ? ` · ${it.kg} kg` : ""}`;
}

function ItemRow({ it, circuitWork }: { it: PlanItem; circuitWork?: number }) {
  const ex = exercise(it.exerciseId);
  return (
    <li>
      <Link href={`/exercise?id=${it.exerciseId}`} className="relative flex items-center gap-3 py-2 active:opacity-60">
        <span className="w-14 shrink-0 overflow-hidden rounded-[12px] bg-raised p-1">
          <Figure id={it.exerciseId} playing={false} halo="var(--c-raised)" label={ex.name} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body">{ex.name}</span>
          <span className="block text-subhead text-label-2 tabular">{rxText(it, circuitWork)}</span>
        </span>
      </Link>
    </li>
  );
}

/** The day's workout as a list: warm-up, main block (or circuit), cool-down. */
export function PlanList({ plan }: { plan: Plan }) {
  const group = (title: string, items: PlanItem[], note?: string, circuitWork?: number) =>
    items.length ? (
      <div className="mt-4 first:mt-0">
        <p className="text-footnote font-bold tracking-[0.08em] text-label-2 uppercase">
          {title}
          {note ? <span className="font-normal tracking-normal normal-case"> · {note}</span> : null}
        </p>
        <ul className="divide-y divide-separator">
          {items.map((it, i) => (
            <ItemRow key={`${it.exerciseId}-${i}`} it={it} circuitWork={circuitWork} />
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <div>
      {group("Warm-up", plan.warmup, `${plan.warmup.length} moves`)}
      {plan.circuit
        ? group("Circuit", plan.main, `${plan.circuit.rounds} rounds · ${plan.circuit.workS} s on, ${plan.circuit.restS} s off`, plan.circuit.workS)
        : group("Workout", plan.main)}
      {group(plan.kind === "recovery" ? "Stretches" : "Cool-down", plan.cooldown)}
    </div>
  );
}
