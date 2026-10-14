"use client";

/**
 * Small, dependency-free SVG charts, built to the dataviz rules in docs/design-system.md:
 * 2px lines, ≤24px bars with 4px rounded tops, hairline recessive grids, one axis, a legend
 * for two or more series plus end labels, text in text colours (never the series colour),
 * a tap/hover tooltip on every mark, and a hidden table for screen readers.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function Tooltip({ x, children, width }: { x: number; children: ReactNode; width: number }) {
  const left = Math.min(Math.max(x - 70, 0), width - 140);
  return (
    <div className="pointer-events-none absolute top-0 z-10 w-[140px] rounded-[10px] bg-surface px-2.5 py-1.5 text-footnote shadow-[0_4px_16px_rgb(0_0_0/0.14)] ring-1 ring-separator/60" style={{ left }}>
      {children}
    </div>
  );
}

export type Series = { name: string; color: string; values: (number | null)[] };

export function LineChart({ series, labels, yMax = 100, yMin = 0, height = 180, format = (v: number) => `${Math.round(v)}`, caption }: { series: Series[]; labels: string[]; yMax?: number; yMin?: number; height?: number; format?: (v: number) => string; caption: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 28, r: series.length > 1 ? 64 : 16, t: 12, b: 22 };
  const n = labels.length;
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const y = (v: number) => pad.t + ih - (ih * (Math.min(Math.max(v, yMin), yMax) - yMin)) / (yMax - yMin || 1);
  const ticks = [yMin, (yMin + yMax) / 2, yMax];

  const path = (vals: (number | null)[]) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
      pen = true;
    });
    return d;
  };

  const onMove = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const rel = clientX - rect.left - pad.l;
    setHover(Math.max(0, Math.min(n - 1, Math.round((rel / iw) * (n - 1)))));
  };

  return (
    <figure>
      {series.length > 1 ? (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Legend">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5 text-footnote text-label-2">
              <span className="h-[3px] w-3.5 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={ref} className="relative touch-pan-y" onPointerMove={(e) => onMove(e.clientX)} onPointerDown={(e) => onMove(e.clientX)} onPointerLeave={() => setHover(null)}>
        <svg width={width} height={height} className="block" aria-hidden>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={t === yMin ? "var(--c-axis)" : "var(--c-grid)"} strokeWidth={1} />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-label-2 text-[11px] tabular">
                {format(t)}
              </text>
            </g>
          ))}
          {labels.map((l, i) =>
            i === 0 || i === n - 1 || (n > 6 && i === Math.floor((n - 1) / 2)) ? (
              <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-label-2 text-[11px]">
                {l}
              </text>
            ) : null,
          )}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--c-axis)" strokeWidth={1} /> : null}
          {series.map((s) => (
            <g key={s.name}>
              <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) =>
                v !== null && (i === lastIndex(s.values) || i === hover) ? <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={s.color} stroke="var(--c-surface)" strokeWidth={2} /> : null,
              )}
            </g>
          ))}
          {series.length > 1
            ? endLabels(series, y).map((l) => (
                <text key={l.name} x={width - pad.r + 8} y={l.y + 4} className="fill-label-2 text-[11px] font-medium">
                  {l.name}
                </text>
              ))
            : null}
        </svg>
        {hover !== null ? (
          <Tooltip x={x(hover)} width={width}>
            <p className="font-semibold text-label">{labels[hover]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center justify-between gap-2 text-label-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
                  {s.name}
                </span>
                <span className="text-label tabular">{s.values[hover] === null ? "–" : format(s.values[hover]!)}</span>
              </p>
            ))}
          </Tooltip>
        ) : null}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <thead>
          <tr>
            <th>Week</th>
            {series.map((s) => (
              <th key={s.name}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={i}>
              <td>{l}</td>
              {series.map((s) => (
                <td key={s.name}>{s.values[i] === null ? "no data" : format(s.values[i]!)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

const lastIndex = (vals: (number | null)[]) => {
  for (let i = vals.length - 1; i >= 0; i--) if (vals[i] !== null) return i;
  return -1;
};

/** End labels, nudged apart when two series finish close together. */
function endLabels(series: Series[], y: (v: number) => number) {
  const out = series
    .map((s) => {
      const i = lastIndex(s.values);
      return i < 0 ? null : { name: s.name, y: y(s.values[i]!) };
    })
    .filter((l): l is { name: string; y: number } => !!l)
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < out.length; i++) if (out[i].y - out[i - 1].y < 13) out[i].y = out[i - 1].y + 13;
  return out;
}

/** Columns over time, one series. An optional dashed-free target line marks the plan. */
export function ColumnChart({ values, labels, target, color = "var(--c-primary)", height = 160, format = (v: number) => `${v}`, caption, unit }: { values: number[]; labels: string[]; target?: number; color?: string; height?: number; format?: (v: number) => string; caption: string; unit: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 28, r: 8, t: 14, b: 22 };
  const n = values.length;
  const max = Math.max(1, target ?? 0, ...values);
  const nice = niceMax(max);
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const band = iw / n;
  const bw = Math.min(24, band - 4);
  const y = (v: number) => pad.t + ih - (ih * v) / nice;

  return (
    <figure>
      <div ref={ref} className="relative">
        <svg width={width} height={height} className="block" aria-hidden onPointerLeave={() => setHover(null)}>
          {[0, nice / 2, nice].map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--c-axis)" : "var(--c-grid)"} />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-label-2 text-[11px] tabular">
                {format(t)}
              </text>
            </g>
          ))}
          {target !== undefined ? <line x1={pad.l} x2={width - pad.r} y1={y(target)} y2={y(target)} stroke="var(--c-label-2)" strokeWidth={1} /> : null}
          {values.map((v, i) => {
            const cx = pad.l + band * i + band / 2;
            const h = Math.max(0, y(0) - y(v));
            const r = Math.min(4, h);
            const x0 = cx - bw / 2;
            const top = y(v);
            return (
              <g key={i} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
                <rect x={cx - band / 2} y={pad.t} width={band} height={ih} fill="transparent" />
                {v > 0 ? (
                  <path
                    d={`M${x0},${y(0)} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${y(0)} Z`}
                    fill={color}
                    opacity={hover === null || hover === i ? 1 : 0.45}
                  />
                ) : null}
              </g>
            );
          })}
          {labels.map((l, i) =>
            i === 0 || i === n - 1 ? (
              <text key={i} x={pad.l + band * i + band / 2} y={height - 6} textAnchor={i === 0 ? "start" : "end"} className="fill-label-2 text-[11px]">
                {l}
              </text>
            ) : null,
          )}
        </svg>
        {hover !== null ? (
          <Tooltip x={pad.l + band * hover + band / 2} width={width}>
            <p className="font-semibold text-label">{labels[hover]}</p>
            <p className="text-label-2">
              <span className="text-label tabular">{format(values[hover])}</span> {unit}
              {target !== undefined ? ` of ${target}` : ""}
            </p>
          </Tooltip>
        ) : null}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <tbody>
          {labels.map((l, i) => (
            <tr key={i}>
              <td>{l}</td>
              <td>
                {format(values[i])} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function niceMax(v: number) {
  if (v <= 4) return 4;
  if (v <= 7) return 7;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

/** One bar per row, value at the tip: pattern scores. Rows with no data say so. */
export function BarList({ rows, max = 100, color = "var(--c-primary)" }: { rows: { label: string; value: number | null; note?: string }[]; max?: number; color?: string }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[84px_1fr_36px] items-center gap-2">
          <span className="truncate text-subhead">{r.label}</span>
          <span className="relative h-2.5 rounded-full bg-fill" aria-hidden>
            {r.value !== null ? <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(3, (100 * Math.min(r.value, max)) / max)}%`, background: color }} /> : null}
          </span>
          <span className={cn("text-right text-subhead tabular", r.value === null ? "text-label-2" : "font-semibold")}>{r.value === null ? "–" : Math.round(r.value)}</span>
          <span className="sr-only">{r.value === null ? "No data yet" : `${Math.round(r.value)} out of ${max}`}</span>
        </li>
      ))}
    </ul>
  );
}

export type DayCell = { day: string; trained: boolean; scheduled: boolean; future: boolean; today: boolean; label: string };

/**
 * Consistency calendar: weeks as columns, Monday at the top. Trained days are filled; missed
 * training days are ringed; rest days stay quiet. Shape, not colour alone, tells them apart.
 */
export function Calendar({ weeks, dayNames }: { weeks: DayCell[][]; dayNames: string[] }) {
  return (
    <figure>
      <div className="flex gap-[3px]">
        <div className="mr-1 flex flex-col gap-[3px]" aria-hidden>
          {dayNames.map((d, i) => (
            <span key={i} className="flex h-[14px] items-center text-[10px] leading-none text-label-2">
              {i % 2 === 0 ? d : ""}
            </span>
          ))}
        </div>
        {weeks.map((w, wi) => (
          <div key={wi} className="flex flex-1 flex-col gap-[3px]">
            {w.map((c) => (
              <span
                key={c.day}
                title={c.label}
                aria-label={c.label}
                role="img"
                className={cn(
                  "h-[14px] rounded-[3px]",
                  c.future ? "bg-transparent" : c.trained ? "bg-primary" : c.scheduled ? "border border-label-3 bg-transparent" : "bg-fill",
                  c.today && "outline outline-2 outline-offset-1 outline-label",
                )}
              />
            ))}
          </div>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-caption text-label-2" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] bg-primary" aria-hidden />
          Trained
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] border border-label-3" aria-hidden />
          Missed
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] bg-fill" aria-hidden />
          Rest day
        </li>
      </ul>
    </figure>
  );
}

/** A stat tile: label, value, optional signed delta. Big values use proportional figures. */
export function Stat({ label, value, delta, deltaGood = true, unit }: { label: string; value: ReactNode; delta?: number | null; deltaGood?: boolean; unit?: string }) {
  const showDelta = delta !== undefined && delta !== null && Math.round(delta) !== 0;
  const up = (delta ?? 0) > 0;
  return (
    <div className="min-w-0 rounded-[var(--radius-cell)] bg-surface p-3">
      <p className="truncate text-footnote text-label-2">{label}</p>
      <p className="mt-0.5 text-title-2">
        {value}
        {unit ? <span className="ml-1 font-sans text-subhead font-medium text-label-2">{unit}</span> : null}
      </p>
      {showDelta ? (
        <p className={cn("text-footnote font-medium", up === deltaGood ? "text-success-ink" : "text-danger-ink")}>
          {up ? "▲" : "▼"} {Math.abs(Math.round(delta!))} vs last week
        </p>
      ) : (
        <p className="text-footnote text-label-2">&nbsp;</p>
      )}
    </div>
  );
}
