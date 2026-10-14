/**
 * Activity-style rings: concentric arcs with round caps on a faint track of the same colour.
 * Values over 1 keep going round, as Apple's rings do once a goal is beaten.
 */
export type RingSpec = { value: number; color: string; label: string };

export function Rings({ rings, size = 120, stroke = 14, gap = 3 }: { rings: RingSpec[]; size?: number; stroke?: number; gap?: number }) {
  const c = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={rings.map((r) => `${r.label} ${Math.round(r.value * 100)}%`).join(", ")}>
      {rings.map((r, i) => {
        const radius = c - stroke / 2 - i * (stroke + gap);
        if (radius <= 0) return null;
        const circ = 2 * Math.PI * radius;
        const v = Math.max(0, r.value);
        const shown = Math.min(v, 1) * circ;
        return (
          <g key={r.label} transform={`rotate(-90 ${c} ${c})`}>
            <circle cx={c} cy={c} r={radius} fill="none" stroke={r.color} strokeOpacity={0.2} strokeWidth={stroke} />
            {v > 0 ? (
              <circle
                cx={c}
                cy={c}
                r={radius}
                fill="none"
                stroke={r.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${Math.max(shown, 0.001)} ${circ}`}
                className="transition-[stroke-dasharray] duration-700 ease-out motion-reduce:transition-none"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
