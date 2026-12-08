"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Gate } from "@/components/app/gate";
import { BarButton, NavBar, Page } from "@/components/ui/nav";
import { Button } from "@/components/ui/controls";
import { EmptyState, Row, Section } from "@/components/ui/list";
import { ConfirmSheet } from "@/components/ui/sheet";
import { SessionEditor } from "@/components/workout/session-editor";
import { setsText } from "@/components/workout/session-text";
import { FEELS, SLEEP, SORENESS } from "@/lib/copy";
import { exercise } from "@/lib/exercises/catalog";
import { KIND_TITLES } from "@/lib/engine/plan";
import { formatDuration, formatLong, formatTime } from "@/lib/dates";
import { actions, useStore } from "@/lib/store/store";
import { backupIfDue } from "@/lib/sync/client";
import type { EntryLog } from "@/lib/store/types";

export default function SessionPage() {
  return (
    <Gate>
      <Suspense>
        <SessionView />
      </Suspense>
    </Gate>
  );
}

/** One workout: what was done, how it felt. Edit fixes a mis-logged set; levels re-derive. */
function SessionView() {
  const id = useSearchParams().get("id");
  const { data } = useStore();
  const router = useRouter();
  const session = useMemo(() => data.sessions.find((s) => s.id === id), [data.sessions, id]);
  const [editing, setEditing] = useState<EntryLog[] | null>(null);
  const [confirm, setConfirm] = useState(false);

  if (!session)
    return (
      <>
        <NavBar title="Workout" back={{ href: "/history", label: "History" }} />
        <Page>
          <EmptyState icon={Trash2} title="This workout isn't here" body="It may have been deleted." action={<Button variant="tinted" href="/history">Back to History</Button>} />
        </Page>
      </>
    );

  const title = session.kind === "test" ? "Strength check" : KIND_TITLES[session.kind];

  return (
    <>
      <NavBar
        title={title}
        back={{ href: "/history", label: "History" }}
        onBack={editing ? () => setEditing(null) : undefined}
        right={
          editing ? (
            <BarButton
              bold
              onClick={() => {
                actions.saveSession({ ...session, entries: editing.filter((e) => e.sets.length) });
                void backupIfDue(true);
                setEditing(null);
              }}
            >
              Save
            </BarButton>
          ) : (
            <BarButton onClick={() => setEditing(session.entries)}>Edit</BarButton>
          )
        }
      />
      <Page>
        <p className="-mt-1 text-subhead text-label-2">
          {formatLong(session.date)}
          {session.source === "guided" ? ` · ${formatTime(session.startedAt)} · ${formatDuration((session.endedAt - session.startedAt) / 1000)}` : " · logged by hand"}
        </p>

        {editing ? (
          <>
            <SessionEditor entries={editing} onChange={setEditing} />
            <Button className="mt-8" variant="plain" onClick={() => setConfirm(true)}>
              <span className="text-danger">Delete this workout</span>
            </Button>
          </>
        ) : (
          <>
            {session.readiness ? (
              <Section>
                <Row title="Sleep" value={SLEEP[session.readiness.sleep - 1]} />
                <Row title="Soreness" value={SORENESS[session.readiness.soreness - 1]} />
              </Section>
            ) : null}
            {session.entries.length === 0 ? (
              <p className="mt-6 px-4 text-subhead text-label-2">Stretching and mobility — nothing to count, everything to gain.</p>
            ) : (
              session.entries.map((e, i) => {
                const ex = exercise(e.exerciseId);
                return (
                  <Section key={i} header={`${ex.name}${e.circuit ? " · circuit" : ""}`} footer={e.swappedFrom ? `Swapped in for ${exercise(e.swappedFrom).name} after it hurt.` : undefined}>
                    {e.sets.map((s, si) => (
                      <Row
                        key={si}
                        title={`Set ${si + 1}`}
                        subtitle={s.feel === "max" ? "Max effort" : e.circuit ? undefined : FEELS[s.feel].title}
                        value={setsText({ ...e, sets: [s] }) + (ex.perSide && s.reps !== undefined ? " each side" : "")}
                      />
                    ))}
                  </Section>
                );
              })
            )}
            <p className="mt-6 px-4 text-footnote text-label-2">
              {session.warmup === false ? "Warm-up skipped. " : ""}
              {session.cooldown === false ? "Cool-down skipped." : ""}
            </p>
          </>
        )}
      </Page>
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this workout?"
        body="It's removed from your history, and your levels and scores are worked out again without it. This can't be undone."
        confirm="Delete workout"
        onConfirm={() => {
          actions.deleteSession(session.id);
          void backupIfDue(true);
          router.replace("/history");
        }}
      />
    </>
  );
}
