"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** A titled group: display-face heading with an optional "See all", then a rounded group. */
export function Section({ header, footer, children, className, action }: { header?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("mt-6 first:mt-2", className)}>
      {header || action ? (
        <div className="flex items-end justify-between px-1 pb-2.5">
          {header ? <h2 className="text-title-3">{header}</h2> : <span />}
          {action}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">{children}</div>
      {footer ? <p className="px-1 pt-2 text-footnote text-label-2">{footer}</p> : null}
    </section>
  );
}

/** "See all", right of a section title. */
export function SeeAll({ href, children = "See all" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="text-subhead font-semibold text-accent-ink active:opacity-60">
      {children}
    </Link>
  );
}

export const TINTS = {
  accent: "bg-accent-soft text-accent-ink",
  solid: "bg-primary text-on-primary",
  success: "bg-success-soft text-success-ink",
  danger: "bg-danger-soft text-danger-ink",
  gray: "bg-fill text-label",
} as const;

/** A round icon badge in the brand's light-blue (or status) tint. Decorative. */
export function IconTile({ icon: Icon, tint = "accent" }: { icon: LucideIcon; tint?: keyof typeof TINTS }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", TINTS[tint])}>
      <Icon className="size-[18px]" strokeWidth={2} aria-hidden />
    </span>
  );
}

type RowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  icon?: LucideIcon;
  tint?: keyof typeof TINTS;
  leading?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  right?: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  className?: string;
};

/** A list row, 48px+, hairline inset past the icon. */
export function Row({ title, subtitle, value, icon, tint, leading, href, onClick, chevron, right, destructive, disabled, className }: RowProps) {
  const hasLead = !!icon || !!leading;
  const body = (
    <>
      {icon ? <IconTile icon={icon} tint={tint} /> : leading}
      <span className="flex min-w-0 flex-1 flex-col py-3">
        <span className={cn("text-body", destructive ? "text-danger" : "text-label")}>{title}</span>
        {subtitle ? <span className="text-subhead text-label-2">{subtitle}</span> : null}
      </span>
      {value !== undefined ? <span className="shrink-0 text-body text-label-2 tabular">{value}</span> : null}
      {right}
      {chevron || href ? <ChevronRight className="-mr-1 size-5 shrink-0 text-label-3" strokeWidth={2.4} aria-hidden /> : null}
      <span aria-hidden className={cn("pointer-events-none absolute right-0 bottom-0 h-px bg-separator", hasLead ? "left-[60px]" : "left-4")} />
    </>
  );
  const cls = cn(
    "relative flex min-h-12 w-full items-center gap-3 px-4 text-left [&:last-child>span:last-child]:hidden",
    (onClick || href) && !disabled && "active:bg-fill",
    disabled && "opacity-40",
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={cls}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}

const TONES = {
  plain: "bg-surface",
  /** The brand's black elevated card (near-black in dark mode): always on the dark token set. */
  hero: "theme-dark bg-hero",
  /** Light Blue subtle background. */
  soft: "bg-accent-soft",
  /** The information banner: primary blue with white text. */
  banner: "theme-dark bg-primary text-white",
  success: "bg-success-soft",
  danger: "bg-danger-soft",
} as const;

export function Card({ children, className, tone = "plain" }: { children: ReactNode; className?: string; tone?: keyof typeof TONES }) {
  return <div className={cn("rounded-[var(--radius-card)] p-5", TONES[tone], tone === "plain" && "shadow-[0_1px_2px_rgb(16_24_40/0.05)]", className)}>{children}</div>;
}

/** Title for a card's content: name left, optional action right. */
export function CardHeader({ title, action, subtitle }: { title: ReactNode; action?: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-title-3">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-subhead text-label-2">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** A chip, as on the brand board: blue (selected or category), light blue, or grey. */
export function Tag({ children, tone = "blue" }: { children: ReactNode; tone?: "blue" | "soft" | "gray" }) {
  return (
    <span className={cn("inline-flex h-8 items-center rounded-full px-3.5 text-subhead font-semibold", tone === "blue" ? "bg-primary text-on-primary" : tone === "soft" ? "bg-accent-soft text-accent-ink" : "bg-fill text-label")}>
      {children}
    </span>
  );
}

const STATUS = {
  active: ["bg-success-soft text-success-ink", "bg-success"],
  done: ["bg-accent-soft text-accent-ink", "bg-primary"],
  upcoming: ["bg-fill text-label-2", "bg-label-3"],
  problem: ["bg-danger-soft text-danger-ink", "bg-danger"],
} as const;

/** A status label: soft background, a dot and a word, so state is never colour alone. */
export function Status({ children, tone }: { children: ReactNode; tone: keyof typeof STATUS }) {
  return (
    <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-footnote font-semibold", STATUS[tone][0])}>
      <span aria-hidden className={cn("size-2 rounded-full", STATUS[tone][1])} />
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
        <Icon className="size-8" strokeWidth={2} aria-hidden />
      </span>
      <p className="text-title-3">{title}</p>
      {body ? <p className="mt-1.5 max-w-72 text-subhead text-label-2">{body}</p> : null}
      {action ? <div className="mt-5 w-full max-w-64">{action}</div> : null}
    </div>
  );
}
