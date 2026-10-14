"use client";

import Link from "next/link";
import { useStore } from "@/lib/store/store";

/** The person's initial in a blue circle, top right on every tab; it opens Settings. */
export function ProfileButton() {
  const { data } = useStore();
  const initial = data.profile?.name.trim().charAt(0).toUpperCase() || "A";
  return (
    <Link href="/settings" aria-label="Settings and profile" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-title-3 text-on-primary active:bg-primary-hover">
      {initial}
    </Link>
  );
}
