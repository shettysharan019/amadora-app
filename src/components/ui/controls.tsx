"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Minus, Plus, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type ButtonProps = {
  children: ReactNode;
  /**
   * The brand's buttons. Primary: `filled` (blue), `dark` (black), `outline` (blue outline),
   * `tinted` (light blue). Secondary: `gray`, `outline-dark`, `contrast` (black on light, white on dark).
   */
  variant?: "filled" | "dark" | "outline" | "tinted" | "gray" | "outline-dark" | "contrast" | "plain" | "danger";
  size?: "lg" | "md" | "sm";
  /** A trailing arrow, for actions that move you forward. */
  arrow?: boolean;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
  label?: string;
};

const VARIANTS = {
  filled: "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-hover disabled:bg-accent-soft disabled:text-accent-ink disabled:opacity-100",
  dark: "bg-logo-ink text-canvas active:opacity-85",
  outline: "border-[1.5px] border-primary text-accent-ink active:bg-accent-soft",
  tinted: "bg-accent-soft text-accent-ink active:opacity-75",
  gray: "bg-fill text-label active:bg-fill-2",
  "outline-dark": "border-[1.5px] border-label text-label active:bg-fill",
  contrast: "bg-label text-canvas active:opacity-85",
  plain: "text-accent-ink font-semibold active:opacity-60",
  danger: "bg-danger-fill text-white active:opacity-85",
};
const SIZES = { lg: "h-[52px] w-full text-headline", md: "h-11 px-5 text-headline", sm: "h-9 px-4 text-subhead font-semibold" };

export function Button({ children, variant = "filled", size = "lg", arrow, onClick, href, disabled, className, type = "button", label }: ButtonProps) {
  const cls = cn("inline-flex items-center justify-center gap-2 rounded-full whitespace-nowrap transition-opacity select-none disabled:opacity-40", VARIANTS[variant], SIZES[size], className);
  const inner = (
    <>
      {children}
      {arrow ? <ArrowRight className="size-5" strokeWidth={2.4} aria-hidden /> : null}
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls} aria-label={label}>
        {inner}
      </Link>
    );
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls} aria-label={label}>
      {inner}
    </button>
  );
}

/** The switch: brand blue when on. */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-[32px] w-[54px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40", checked ? "bg-primary" : "bg-fill-2")}
    >
      <span aria-hidden className={cn("absolute top-[3px] left-[3px] size-[26px] rounded-full bg-white shadow-[0_2px_6px_rgb(16_24_40/0.2)] transition-transform duration-200", checked && "translate-x-[22px]")} />
    </button>
  );
}

/** A pill segmented control. The chosen segment is raised, bold and blue: not only recoloured. */
export function Segmented<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-fill p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn("h-9 flex-1 rounded-full px-2 text-subhead whitespace-nowrap transition-colors", on ? "bg-surface font-semibold text-accent-ink shadow-[0_1px_3px_rgb(16_24_40/0.12)]" : "font-medium text-label-2")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * − value + with big targets, for reps, seconds and kilograms. The value is also a field: tap it
 * and type the number instead of tapping + over and over.
 */
export function Stepper({ value, onChange, min = 0, max = 999, step = 1, unit, label, size = "md" }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; label: string; size?: "md" | "lg" }) {
  const big = size === "lg";
  const whole = Number.isInteger(step);
  // What's being typed; null when the field isn't being edited and shows the value itself.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(value);
  const btn = cn("flex shrink-0 items-center justify-center rounded-full bg-fill text-label active:bg-fill-2 disabled:opacity-30", big ? "size-14" : "size-10");
  const type = (text: string) => {
    const clean = text.replace(",", ".").replace(whole ? /[^0-9]/g : /[^0-9.]/g, "");
    setDraft(clean);
    const n = parseFloat(clean);
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, +n.toFixed(whole ? 0 : 1))));
  };
  return (
    <div className="flex items-center gap-3" role="group" aria-label={label}>
      <button type="button" className={btn} aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))}>
        <Minus className={big ? "size-6" : "size-4"} strokeWidth={2.6} aria-hidden />
      </button>
      <label className={cn("flex min-w-14 items-baseline justify-center whitespace-nowrap tabular", big ? "text-[44px] leading-none font-bold tracking-[-0.02em]" : "text-[18px] font-semibold")}>
        <input
          type="text"
          inputMode={whole ? "numeric" : "decimal"}
          enterKeyHint="done"
          aria-label={label}
          value={shown}
          onFocus={(e) => {
            setDraft(String(value));
            e.currentTarget.select();
          }}
          onChange={(e) => type(e.target.value)}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          style={{ width: `${Math.max(1, shown.length) + 0.3}ch` }}
          className="rounded-[10px] bg-transparent text-center caret-primary outline-none focus:bg-fill"
        />
        {unit ? <span className={cn("ml-1 font-sans font-medium text-label-2", big ? "text-title-3" : "text-subhead")}>{unit}</span> : null}
      </label>
      <button type="button" className={btn} aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, +(value + step).toFixed(2)))}>
        <Plus className={big ? "size-6" : "size-4"} strokeWidth={2.6} aria-hidden />
      </button>
    </div>
  );
}

/** A big tappable choice card with a tick, for onboarding and settings sheets. */
export function Choice({ selected, onClick, title, detail, icon }: { selected: boolean; onClick: () => void; title: ReactNode; detail?: ReactNode; icon?: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn("flex w-full items-center gap-3 rounded-[var(--radius-cell)] border-[1.5px] px-4 py-3.5 text-left transition-colors", selected ? "border-primary bg-accent-soft" : "border-separator bg-surface")}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-headline">{title}</span>
        {detail ? <span className="block text-subhead text-label-2">{detail}</span> : null}
      </span>
      <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-primary" : "border-label-3")}>
        {selected ? <span className="size-3 rounded-full bg-primary" /> : null}
      </span>
    </button>
  );
}

/** A small toggleable pill (days of the week, problem areas, dumbbell weights). */
export function Pill({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cn("flex h-10 min-w-11 items-center justify-center gap-1.5 rounded-full px-4 text-subhead font-semibold whitespace-nowrap transition-colors", on ? "bg-primary text-on-primary" : "bg-fill text-label")}
    >
      {on ? <Check className="size-4" strokeWidth={3} aria-hidden /> : null}
      {children}
    </button>
  );
}

/** The brand's input field: a white pill with a leading icon and a blue focus ring. */
export function TextField({
  icon: Icon,
  value,
  onChange,
  placeholder,
  label,
  autoComplete,
  type = "text",
}: {
  icon: LucideIcon;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  autoComplete?: string;
  type?: "text" | "search" | "email" | "password" | "number";
}) {
  return (
    <label className="flex h-12 items-center gap-3 rounded-full border-[1.5px] border-separator bg-surface px-4 focus-within:border-primary">
      <Icon className="size-5 shrink-0 text-label-2" strokeWidth={1.9} aria-hidden />
      <span className="sr-only">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="min-w-0 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label-2"
      />
    </label>
  );
}
