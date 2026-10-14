/**
 * Quiet brand decoration behind a figure: a soft light-blue wave (the logo's swoosh, softened) and
 * the logo's blue dot. Purely decorative (aria-hidden), always behind content, never carrying meaning.
 */
import { smooth } from "@/lib/body/shapes";
import { cn } from "@/lib/cn";

type Pt = [number, number];

const WAVE: Pt[] = [
  [20, 250],
  [110, 150],
  [230, 120],
  [340, 170],
  [420, 260],
  [420, 330],
  [20, 330],
];

export function Blobs({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}>
      <path d={smooth(WAVE, 0.85)} fill="var(--c-accent-soft)" />
      <circle cx={372} cy={30} r={11} fill="var(--c-primary)" />
    </svg>
  );
}
