"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { load, useStore } from "@/lib/store/store";
import { Splash } from "@/components/app/gate";

/** The front door: Today if you've set up, onboarding if not. */
export default function Home() {
  const { ready, data } = useStore();
  const router = useRouter();
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (ready) router.replace(data.profile ? "/today" : "/welcome");
  }, [ready, data.profile, router]);
  return <Splash />;
}
