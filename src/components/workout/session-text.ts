import { exercise } from "@/lib/exercises/catalog";
import type { EntryLog, SessionLog } from "@/lib/store/types";

/** "12 · 12 · 11", "30 s · 30 s", "10 · 10 @ 8 kg". */
export function setsText(e: EntryLog): string {
  const parts = e.sets.map((s) => (s.seconds !== undefined && s.reps === undefined ? `${s.seconds} s` : `${s.reps ?? 0}`));
  const kgs = [...new Set(e.sets.map((s) => s.kg).filter((k): k is number => k !== undefined))];
  return `${parts.join(" · ")}${kgs.length === 1 ? ` @ ${kgs[0]} kg` : kgs.length > 1 ? ` @ ${kgs.join("/")} kg` : ""}`;
}

/** One line per strength exercise, for the History text log. Circuits fold into one line. */
export function sessionLines(s: SessionLog): string[] {
  const lines: string[] = [];
  const circuit = s.entries.filter((e) => e.circuit);
  for (const e of s.entries) {
    if (e.circuit) continue;
    lines.push(`${exercise(e.exerciseId).name}  ${setsText(e)}`);
  }
  if (circuit.length) {
    const rounds = Math.max(...circuit.map((e) => e.sets.length));
    lines.push(`Circuit ×${rounds}: ${circuit.map((e) => exercise(e.exerciseId).name).join(", ")}`);
  }
  return lines;
}
