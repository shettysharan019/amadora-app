"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./controls";

/**
 * A bottom sheet over a dimmed screen. Escape or a tap outside closes it. It renders into the
 * body, outside any `.theme-dark` scope, so a sheet on a dark screen passes `dark`.
 */
export function Sheet({ open, onClose, title, children, dismissable = true, dark = false, className }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; dismissable?: boolean; dark?: boolean; className?: string }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismissable && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, dismissable]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-scrim animate-[fade-in_200ms_ease-out]" onClick={() => dismissable && onClose()} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn("pb-safe relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-canvas text-label outline-none animate-[sheet-in_320ms_cubic-bezier(0.32,0.72,0,1)]", dark && "theme-dark", className)}
      >
        <div className="sticky top-0 z-10 bg-canvas/95 backdrop-blur">
          <div className="mx-auto mt-2 h-[5px] w-10 rounded-full bg-fill-2" aria-hidden />
          {title ? (
            <div className="flex items-center justify-between px-5 pt-3 pb-2">
              <h2 className="text-title-3">{title}</h2>
              {dismissable ? (
                <button type="button" onClick={onClose} aria-label="Close" className="flex size-9 items-center justify-center rounded-full bg-fill text-label">
                  <X className="size-4" strokeWidth={3} aria-hidden />
                </button>
              ) : null}
            </div>
          ) : (
            <div className="h-3" />
          )}
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Asks before anything that can't be undone: what happens, then confirm or cancel. */
export function ConfirmSheet({ open, onClose, title, body, confirm, onConfirm, destructive = true, dark }: { open: boolean; onClose: () => void; title: string; body: ReactNode; confirm: string; onConfirm: () => void; destructive?: boolean; dark?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} dark={dark}>
      <div className="text-subhead text-label-2">{body}</div>
      <div className="mt-5 flex flex-col gap-2">
        <Button variant={destructive ? "danger" : "filled"} onClick={onConfirm}>
          {confirm}
        </Button>
        <Button variant="plain" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
