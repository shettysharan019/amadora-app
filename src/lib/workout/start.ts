"use client";

import { dayKey } from "@/lib/dates";
import type { Plan } from "@/lib/engine/plan";
import { actions, getData } from "@/lib/store/store";
import type { Readiness } from "@/lib/store/types";
import { newId, stepsFor, testSteps, type Active } from "./active";

/** Begin today's planned session. The player at /workout picks it up from the store. */
export function startPlan(plan: Plan, readiness?: Readiness) {
  const now = Date.now();
  const a: Active = {
    id: newId(),
    date: dayKey(now),
    startedAt: now,
    kind: plan.kind,
    rotation: plan.rotation,
    variant: plan.variant,
    light: plan.light,
    readiness,
    steps: stepsFor(plan),
    index: 0,
    logs: {},
    swaps: {},
    skipped: [],
  };
  actions.setActive(a);
}

/** Begin the strength check (first run, and every six weeks). */
export function startTest() {
  const p = getData().profile;
  if (!p) return;
  const now = Date.now();
  actions.setActive({
    id: newId(),
    date: dayKey(now),
    startedAt: now,
    kind: "test",
    rotation: null,
    light: false,
    steps: testSteps(p),
    index: 0,
    logs: {},
    swaps: {},
    skipped: [],
  });
}
