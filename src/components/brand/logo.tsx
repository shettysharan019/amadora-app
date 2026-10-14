import { LOGO_BLUE, LOGO_INK, LOGO_VIEWBOX } from "@/lib/brand/logo-paths";
import { cn } from "@/lib/cn";

const VB = `${LOGO_VIEWBOX.x} ${LOGO_VIEWBOX.y} ${LOGO_VIEWBOX.w} ${LOGO_VIEWBOX.h}`;

/**
 * The Amadora mark. `brand` follows the theme (black swooshes on light, white on dark, the wave
 * and dot always blue); `mono` is all white, for the blue tile. Decorative unless `label`.
 */
export function LogoMark({ height = 28, tone = "brand", label, className }: { height?: number; tone?: "brand" | "mono"; label?: string; className?: string }) {
  const width = (height * LOGO_VIEWBOX.w) / LOGO_VIEWBOX.h;
  return (
    <svg viewBox={VB} width={width} height={height} className={cn("shrink-0", className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={LOGO_INK} fill={tone === "mono" ? "#ffffff" : "var(--c-logo-ink)"} fillRule="evenodd" />
      <path d={LOGO_BLUE} fill={tone === "mono" ? "#ffffff" : "var(--c-primary)"} fillRule="evenodd" />
    </svg>
  );
}

/**
 * The lockup: mark + "amadora". `row` (the header, as on the brand board's light variation) or
 * `stacked` (the black hero tile: mark above the name).
 */
export function Logo({ size = 28, layout = "row", className }: { size?: number; layout?: "row" | "stacked"; className?: string }) {
  if (layout === "stacked")
    return (
      <span className={cn("inline-flex flex-col items-center", className)} role="img" aria-label="Amadora">
        <LogoMark height={size * 2.4} />
        <span aria-hidden className="mt-3 font-[family-name:var(--font-wordmark)] font-semibold tracking-[-0.01em] text-label" style={{ fontSize: size * 1.6, lineHeight: 1 }}>
          amadora
        </span>
      </span>
    );
  return (
    <span className={cn("inline-flex items-center gap-2", className)} role="img" aria-label="Amadora">
      <LogoMark height={size} />
      <span aria-hidden className="font-[family-name:var(--font-wordmark)] font-semibold tracking-[-0.01em] text-label" style={{ fontSize: size * 0.95, lineHeight: 1 }}>
        amadora
      </span>
    </span>
  );
}
