"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gate, useToday } from "@/components/app/gate";
import { BarButton, NavBar, Page } from "@/components/ui/nav";
import { Section } from "@/components/ui/list";
import { SessionEditor } from "@/components/workout/session-editor";
import { KIND_TITLES } from "@/lib/engine/plan";
import { actions } from "@/lib/store/store";
import { backupIfDue } from "@/lib/sync/client";
import type { EntryLog, SessionKind } from "@/lib/store/types";
import { newId } from "@/lib/workout/active";

const KINDS: SessionKind[] = ["upper", "lower", "full", "conditioning", "easy"];

export default function LogPage() {
  return (
    <Gate>
      <LogWorkout />
    </Gate>
  );
}

/** A workout done without the app, entered by hand. It counts for streaks, scores and levels. */
function LogWorkout() {
  const today = useToday();
  const router = useRouter();
  const [date, setDate] = useState<string>("");
  const [kind, setKind] = useState<SessionKind>("full");
  const [entries, setEntries] = useState<EntryLog[]>([]);
  const day = date || today;

  function save() {
    if (!entries.length || !day) return;
    const at = Date.parse(`${day}T12:00:00`);
    actions.saveSession({ id: newId(), date: day, startedAt: at, endedAt: at, kind, rotation: null, entries: entries.filter((e) => e.sets.length), source: "manual" });
    void backupIfDue(true);
    router.replace("/history");
  }

  return (
    <>
      <NavBar
        title="Log a workout"
        back={{ href: "/history", label: "History" }}
        right={
          <BarButton bold onClick={save} label="Save workout">
            <span className={entries.length ? "" : "opacity-40"}>Save</span>
          </BarButton>
        }
      />
      <Page>
        <Section footer="Logged workouts don't move the weekly rotation, so tomorrow's plan stays the same.">
          <label className="flex min-h-11 items-center justify-between gap-3 px-4">
            <span className="text-body">Date</span>
            <input type="date" value={day} max={today} onChange={(e) => setDate(e.target.value)} className="bg-transparent text-right text-body text-accent-ink outline-none" />
          </label>
          <label className="flex min-h-11 items-center justify-between gap-3 border-t border-separator/60 px-4">
            <span className="text-body">Type</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as SessionKind)} className="bg-transparent text-right text-body text-accent-ink outline-none">
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_TITLES[k]}
                </option>
              ))}
            </select>
          </label>
        </Section>
        <SessionEditor entries={entries} onChange={setEntries} />
      </Page>
    </>
  );
}
