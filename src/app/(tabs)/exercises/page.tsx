"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { NavBar, Page } from "@/components/ui/nav";
import { ProfileButton } from "@/components/app/profile-button";
import { Figure } from "@/components/figure/figure";
import { TextField } from "@/components/ui/controls";
import { EXERCISES, LADDERS, DB_LADDERS, MUSCLE_NAMES, TRACKS, TRACK_NAMES, type Exercise, type Muscle } from "@/lib/exercises/catalog";
import { deriveStates } from "@/lib/engine/progression";
import { allowed } from "@/lib/engine/rx";
import { useStore } from "@/lib/store/store";
import { cn } from "@/lib/cn";

const mainMuscles = (e: Exercise) =>
  (Object.entries(e.muscles) as [Muscle, number][])
    .filter(([, w]) => w >= 0.8)
    .map(([m]) => MUSCLE_NAMES[m])
    .join(", ");

/** The whole library, offline: every ladder in order, with where you are on each. */
export default function ExercisesPage() {
  const { data } = useStore();
  const p = data.profile!;
  const [q, setQ] = useState("");
  const states = useMemo(() => deriveStates(data), [data]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const keep = (e: Exercise) => !term || e.name.toLowerCase().includes(term) || mainMuscles(e).toLowerCase().includes(term);
    const out: { title: string; items: Exercise[]; current?: string }[] = [];
    for (const t of TRACKS) {
      const ids = [...LADDERS[t], ...(DB_LADDERS[t] ?? [])];
      const items = ids.map((id) => EXERCISES.find((e) => e.id === id)!).filter(keep);
      if (items.length) out.push({ title: TRACK_NAMES[t], items, current: states[t]?.exerciseId });
    }
    const roles: [string, Exercise["role"]][] = [
      ["Conditioning", "conditioning"],
      ["Warm-up", "warmup"],
      ["Cool-down & stretches", "cooldown"],
    ];
    for (const [title, role] of roles) {
      const items = EXERCISES.filter((e) => e.role === role && !e.track).filter(keep);
      if (items.length) out.push({ title, items });
    }
    const extra = EXERCISES.filter((e) => e.role === "strength" && e.track && !LADDERS[e.track].includes(e.id) && !(DB_LADDERS[e.track] ?? []).includes(e.id)).filter(keep);
    if (extra.length) out.push({ title: "More strength", items: extra });
    return out;
  }, [q, states]);

  return (
    <>
      <NavBar title="Exercises" right={<ProfileButton />} />
      <Page tabs>
        <TextField icon={Search} type="search" label="Search exercises" value={q} onChange={setQ} placeholder="Search exercises or muscles" />
        {groups.map((g) => (
          <section key={g.title} className="mt-6">
            <h2 className="px-1 pb-2.5 text-title-3">{g.title}</h2>
            <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
              {g.items.map((e) => {
                const here = g.current === e.id;
                const can = allowed(e, p);
                return (
                  <li key={e.id} className="border-b border-separator/60 last:border-0">
                    <Link href={`/exercise?id=${e.id}`} className={cn("flex items-center gap-3 px-3 py-2 active:bg-fill", !can && "opacity-55")}>
                      <span className="w-16 shrink-0 rounded-[10px] bg-canvas p-1">
                        <Figure id={e.id} playing={false} halo="var(--c-canvas)" label={e.name} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body">{e.name}</span>
                        <span className="block truncate text-footnote text-label-2">{mainMuscles(e) || (e.role === "cooldown" ? "Stretch" : "Mobility")}</span>
                      </span>
                      {here ? <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-caption font-semibold text-on-primary">You&apos;re here</span> : null}
                      {!can ? <span className="shrink-0 text-caption text-label-2">{e.needs === "bar" ? "Needs a bar" : e.needs === "dumbbells" ? "Needs dumbbells" : "Left out"}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {groups.length === 0 ? <p className="py-12 text-center text-subhead text-label-2">Nothing matches &ldquo;{q}&rdquo;.</p> : null}
      </Page>
    </>
  );
}
