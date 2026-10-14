"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BarChart3, ChevronLeft, Dumbbell, History, House } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The top bar: the page's name sits in the bar itself, left-aligned beside the back button, and
 * stays put while the content scrolls under it (a hairline appears once it does). One bar per
 * page; the name is never repeated in the content. The back button is a white circle with a chevron.
 * Home passes `brand` (the logo) in place of a title; its heading is the greeting below.
 */
export function NavBar({ title, brand, back, right, onBack }: { title?: string; brand?: ReactNode; back?: { href?: string; label: string }; right?: ReactNode; onBack?: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header>
      <div className={cn("pt-safe fixed inset-x-0 top-0 z-30 bg-canvas/90 backdrop-blur-xl transition-colors duration-200", scrolled ? "border-b border-separator" : "border-b border-transparent")}>
        <div className="mx-auto flex h-14 max-w-md items-center gap-3 px-4">
          {back ? (
            <button
              type="button"
              aria-label={`Back to ${back.label}`}
              onClick={() => (onBack ? onBack() : back.href ? router.push(back.href) : router.back())}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-label shadow-float active:bg-fill"
            >
              <ChevronLeft className="size-6" strokeWidth={2.2} aria-hidden />
            </button>
          ) : null}
          {brand ? <div className="flex min-w-0 flex-1 items-center">{brand}</div> : <h1 className="min-w-0 flex-1 truncate text-title-2">{title}</h1>}
          {right ? <div className="flex shrink-0 items-center justify-end">{right}</div> : null}
        </div>
      </div>
      <div className="pt-safe">
        <div className="h-16" />
      </div>
    </header>
  );
}

/** A text or icon action for the right side of the bar. */
export function BarButton({ children, onClick, href, bold, label }: { children: ReactNode; onClick?: () => void; href?: string; bold?: boolean; label?: string }) {
  const cls = cn("flex h-11 min-w-11 items-center justify-end text-body text-accent-ink", bold && "font-bold");
  if (href)
    return (
      <Link href={href} className={cls} aria-label={label}>
        {children}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={cls} aria-label={label}>
      {children}
    </button>
  );
}

const TABS = [
  { href: "/today", label: "Home", icon: House },
  { href: "/history", label: "History", icon: History },
  { href: "/progress", label: "Progress", icon: BarChart3 },
  { href: "/exercises", label: "Exercises", icon: Dumbbell },
] as const;

/**
 * The brand's floating navigation bar: a white rounded bar of icon + name tabs. The current tab's
 * icon sits in a filled blue pill and its name turns bold (shape and weight, not only colour), and
 * it carries aria-current.
 */
export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md px-4">
      <ul className="mb-3 flex h-[76px] items-stretch rounded-[28px] bg-bar px-1.5 shadow-float">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href} className="flex min-w-0 flex-1">
              <Link href={href} aria-current={active ? "page" : undefined} className="group flex min-w-0 flex-1 flex-col items-center justify-center gap-1">
                <span className={cn("flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200", active ? "bg-primary text-on-primary" : "text-label group-active:bg-fill")}>
                  <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.9} aria-hidden />
                </span>
                <span className={cn("max-w-full truncate text-caption", active ? "font-bold text-label" : "font-medium text-label-2")}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Every screen sits in this column: phone width, centred on anything larger. */
export function Page({ children, tabs = false, className }: { children: ReactNode; tabs?: boolean; className?: string }) {
  return <main className={cn("mx-auto min-h-dvh max-w-md px-4", tabs ? "pb-[calc(76px+12px+env(safe-area-inset-bottom)+28px)]" : "pb-[calc(env(safe-area-inset-bottom)+32px)]", className)}>{children}</main>;
}
