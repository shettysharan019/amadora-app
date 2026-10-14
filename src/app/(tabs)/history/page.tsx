"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CalendarCheck, Plus } from "lucide-react";
import { useToday } from "@/components/app/gate";
import { NavBar, Page } from "@/components/ui/nav";
import { ProfileButton } from "@/components/app/profile-button";
import { Button } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/list";
import { sessionLines } from "@/components/workout/session-text";
import { KIND_TITLES } from "@/lib/engine/plan";
import {
  formatDayMonth,
  formatDuration,
  relativeDay,
  weekStart,
} from "@/lib/dates";
import { useStore } from "@/lib/store/store";

/** Every workout, newest first, as a readable text log. Tap one to see or fix it. */
export default function HistoryPage() {
  const { data } = useStore();
  const today = useToday();

  const weeks = useMemo(() => {
    const sorted = [...data.sessions].sort(
      (a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt,
    );
    const groups: { start: string; items: typeof sorted }[] = [];
    for (const s of sorted) {
      const wk = weekStart(s.date);
      const g = groups[groups.length - 1];
      if (g && g.start === wk) g.items.push(s);
      else groups.push({ start: wk, items: [s] });
    }
    return groups;
  }, [data.sessions]);

  const thisWeek = today ? weekStart(today) : "";

  return (
    <>
      <NavBar title="History" right={<ProfileButton />} />
      <Page tabs>
        {weeks.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No workouts yet"
            body="Finish today's session and it shows up here, set by set. Did one without the app? Log it by hand."
            action={
              <Button variant="tinted" href="/log">
                Log a workout
              </Button>
            }
          />
        ) : (
          <>
            <Button variant="tinted" href="/log" className="mt-2">
              <Plus className="size-5" strokeWidth={2.4} aria-hidden />
              Log a workout
            </Button>
            {weeks.map((w) => (
              <section key={w.start} className="mt-6">
                <h2 className="px-1 pb-2.5 text-title-3">
                  {w.start === thisWeek
                    ? "This week"
                    : `Week of ${formatDayMonth(w.start)}`}{" "}
                  <span className="font-sans text-subhead font-normal text-label-2">
                    · {w.items.length}{" "}
                    {w.items.length === 1 ? "workout" : "workouts"}
                  </span>
                </h2>
                <ul className="overflow-hidden rounded-[var(--radius-cell)] bg-surface">
                  {w.items.map((s) => {
                    const lines = sessionLines(s);
                    return (
                      <li
                        key={s.id}
                        className="border-b border-separator/60 last:border-0"
                      >
                        <Link
                          href={`/session?id=${s.id}`}
                          className="block px-4 py-3 active:bg-fill"
                        >
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="text-headline">
                              {s.kind === "test"
                                ? "Strength check"
                                : KIND_TITLES[s.kind]}
                            </span>
                            <span className="shrink-0 text-subhead text-label-2">
                              {today ? relativeDay(s.date, today) : ""}
                              {s.source === "guided"
                                ? ` · ${formatDuration((s.endedAt - s.startedAt) / 1000)}`
                                : " · logged"}
                            </span>
                          </span>
                          {lines.length ? (
                            <span className="mt-1.5 block text-subhead leading-5 text-label-2 tabular">
                              {lines.slice(0, 6).map((l, i) => (
                                <span key={i} className="block truncate">
                                  {l}
                                </span>
                              ))}
                              {lines.length > 6 ? (
                                <span className="block">
                                  +{lines.length - 6} more
                                </span>
                              ) : null}
                            </span>
                          ) : (
                            <span className="mt-1 block text-footnote text-label-2">
                              Stretching and mobility
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </Page>
    </>
  );
}
