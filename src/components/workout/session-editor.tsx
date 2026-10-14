"use client";

import { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button, Segmented, Stepper, TextField } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/sheet";
import { Figure } from "@/components/figure/figure";
import { EXERCISES, TRACK_NAMES, exercise, type Track } from "@/lib/exercises/catalog";
import { FEELS } from "@/lib/copy";
import type { EntryLog, Feel, SetLog } from "@/lib/store/types";

const FEEL_OPTIONS = [
  { value: "easy" as Feel, label: "Easy" },
  { value: "right" as Feel, label: "Right" },
  { value: "hard" as Feel, label: "Hard" },
];

/** Edit a workout's exercises and sets. Changes go up via `onChange`; the page saves. */
export function SessionEditor({ entries, onChange }: { entries: EntryLog[]; onChange: (e: EntryLog[]) => void }) {
  const [picking, setPicking] = useState(false);

  const update = (i: number, e: EntryLog) => onChange(entries.map((x, j) => (j === i ? e : x)));
  const updateSet = (i: number, si: number, s: SetLog) => update(i, { ...entries[i], sets: entries[i].sets.map((x, j) => (j === si ? s : x)) });

  return (
    <div>
      {entries.map((e, i) => {
        const ex = exercise(e.exerciseId);
        const hold = ex.measure === "hold" || (e.circuit ?? false);
        return (
          <section key={`${e.exerciseId}-${i}`} className="mt-5">
            <div className="flex items-center justify-between px-4 pb-1.5">
              <h2 className="text-headline">
                {ex.name}
                {e.circuit ? " · circuit" : ""}
              </h2>
              <button type="button" className="flex h-8 items-center gap-1 text-footnote text-danger" onClick={() => onChange(entries.filter((_, j) => j !== i))}>
                <Trash2 className="size-4" aria-hidden /> Remove
              </button>
            </div>
            <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
              {e.sets.map((s, si) => (
                <li key={si} className="flex flex-col gap-2 border-b border-separator/60 px-4 py-3 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-subhead font-semibold text-label-2">Set {si + 1}</span>
                    <Stepper
                      label={hold ? "Seconds" : "Reps"}
                      value={hold ? s.seconds ?? 0 : s.reps ?? 0}
                      onChange={(v) => updateSet(i, si, hold ? { ...s, seconds: v } : { ...s, reps: v })}
                      step={hold ? 5 : 1}
                      unit={hold ? "s" : ex.perSide ? "/side" : undefined}
                    />
                  </div>
                  {s.kg !== undefined || ex.needs === "dumbbells" ? (
                    <div className="flex items-center justify-between">
                      <span className="text-subhead text-label-2">Weight</span>
                      <Stepper label="Weight" value={s.kg ?? 0} onChange={(v) => updateSet(i, si, { ...s, kg: v })} step={0.5} unit="kg" />
                    </div>
                  ) : null}
                  {s.feel !== "max" && !e.circuit ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-subhead text-label-2">Felt</span>
                      <div className="w-52">
                        <Segmented label={`Set ${si + 1} felt`} value={s.feel} onChange={(f) => updateSet(i, si, { ...s, feel: f })} options={FEEL_OPTIONS} />
                      </div>
                    </div>
                  ) : null}
                  {e.sets.length > 1 ? (
                    <button type="button" className="self-end text-footnote text-danger" onClick={() => update(i, { ...e, sets: e.sets.filter((_, j) => j !== si) })}>
                      Remove set
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            <button type="button" className="mt-1.5 flex h-9 items-center gap-1 px-4 text-subhead text-accent-ink" onClick={() => update(i, { ...e, sets: [...e.sets, { ...e.sets[e.sets.length - 1] }] })}>
              <Plus className="size-4" aria-hidden /> Add set
            </button>
          </section>
        );
      })}
      <Button className="mt-6" variant="tinted" onClick={() => setPicking(true)}>
        <Plus className="size-5" aria-hidden /> Add exercise
      </Button>
      <p className="mt-2 px-4 text-footnote text-label-2">&ldquo;Felt&rdquo; drives progression: {FEELS.easy.title.toLowerCase()} adds two reps next time, {FEELS.right.title.toLowerCase()} adds one.</p>
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          const ex = exercise(id);
          onChange([...entries, { exerciseId: id, sets: [ex.measure === "hold" ? { seconds: 30, feel: "right" } : { reps: 10, feel: "right", ...(ex.needs === "dumbbells" ? { kg: 5 } : {}) }] }]);
          setPicking(false);
        }}
      />
    </div>
  );
}

export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const match = EXERCISES.filter((e) => e.role === "strength" || e.role === "conditioning").filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()));
    const by = new Map<string, typeof match>();
    for (const e of match) {
      const k = e.track ? TRACK_NAMES[e.track as Track] : "Conditioning";
      by.set(k, [...(by.get(k) ?? []), e]);
    }
    return [...by.entries()];
  }, [q]);
  return (
    <Sheet open={open} onClose={onClose} title="Add exercise">
      <TextField icon={Search} type="search" label="Search exercises" value={q} onChange={setQ} placeholder="Search" />
      {groups.map(([name, list]) => (
        <section key={name} className="mt-4">
          <h3 className="px-1 pb-2 text-headline">{name}</h3>
          <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
            {list.map((e) => (
              <li key={e.id} className="border-b border-separator/60 last:border-0">
                <button type="button" onClick={() => onPick(e.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left active:bg-fill">
                  <span className="w-12 shrink-0">
                    <Figure id={e.id} playing={false} label={e.name} />
                  </span>
                  <span className="text-body">{e.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {groups.length === 0 ? <p className="py-8 text-center text-subhead text-label-2">Nothing matches &ldquo;{q}&rdquo;.</p> : null}
    </Sheet>
  );
}
