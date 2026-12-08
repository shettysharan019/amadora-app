"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import { Bell, CloudUpload, Download, Dumbbell, HeartPulse, LogOut, Mic, RotateCcw, Target, Timer, Trash2, Upload, User, UserRound, CalendarDays } from "lucide-react";
import { Gate, useToday } from "@/components/app/gate";
import { Logo } from "@/components/brand/logo";
import { WatchSyncSettings } from "@/components/app/watch-sync-settings";
import { NavBar, Page } from "@/components/ui/nav";
import { Row, Section } from "@/components/ui/list";
import { Button, Choice, Pill, Segmented, Stepper, TextField, Toggle } from "@/components/ui/controls";
import { ConfirmSheet, Sheet } from "@/components/ui/sheet";
import { GOALS, SCHEDULES } from "@/lib/copy";
import { JOINTS, JOINT_NAMES, type Joint } from "@/lib/exercises/catalog";
import { PRESET_DAYS, trainingDays } from "@/lib/engine/plan";
import { dayKey, deviceZone, formatClock, formatDayMonth, formatTime, weekdayNames } from "@/lib/dates";
import { actions, flushed, getData, useStore } from "@/lib/store/store";
import { fromSnapshot, merge, toSnapshot } from "@/lib/store/snapshot";
import { EMPTY, type Goal, type Minutes, type Profile, type SchedulePreset, type Sex } from "@/lib/store/types";
import {
  backupIfDue,
  deleteAccount,
  disablePush,
  enablePush,
  getAccount,
  getReminder,
  pushSupport,
  saveReminder,
  sendTestPush,
  type Account,
  type PushSupport,
} from "@/lib/sync/client";
import { startTest } from "@/lib/workout/start";

const noop = () => () => {};
const DUMBBELLS = [1, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12, 12.5, 15, 17.5, 20, 22.5, 25];

export default function SettingsPage() {
  return (
    <Gate>
      <Suspense>
        <Settings />
      </Suspense>
    </Gate>
  );
}

type SheetName = null | "you" | "goal" | "schedule" | "gear" | "joints" | "erase" | "delete" | "import";

function Settings() {
  const { data } = useStore();
  const p = data.profile!;
  const router = useRouter();
  const params = useSearchParams();
  const [sheet, setSheet] = useState<SheetName>(null);
  const [account, setAccount] = useState<Account | "offline" | undefined>(undefined);
  const support = useSyncExternalStore<PushSupport>(noop, pushSupport, () => "unsupported");
  const today = useToday();
  const [reminder, setReminder] = useState<{ available: boolean; time: string; enabled: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<Profile>) => {
    const next = { ...p, ...patch };
    actions.setProfile(next);
    if (patch.schedule && reminder?.enabled && account && account !== "offline") {
      void saveReminder({ time: reminder.time, timeZone: deviceZone(), days: trainingDays(next), enabled: true });
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const a = await getAccount();
      if (cancelled) return;
      setAccount(a);
      if (a && a !== "offline") {
        if (getData().meta.ownerId !== a.id) actions.setMeta({ ownerId: a.id, ownerEmail: a.email, skippedSignIn: false });
        if (params.get("signedIn")) void backupIfDue(true);
        const r = await getReminder();
        if (!cancelled && r) setReminder({ available: r.available, time: r.reminder?.time ?? data.meta.reminder?.time ?? "07:30", enabled: !!r.reminder?.enabled });
      } else if (a === null && getData().meta.ownerId) {
        actions.setMeta({ ownerId: undefined });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setReminderOn(on: boolean, time = reminder?.time ?? "07:30") {
    setBusy(true);
    setNote(null);
    try {
      if (on) {
        const push = await enablePush();
        if (push !== "ok") {
          setNote(push === "denied" ? "Notifications are blocked. Allow them for Amadora in your phone's settings." : "Couldn't turn on notifications on this phone. Try again.");
          return;
        }
      }
      const err = await saveReminder({ time, timeZone: deviceZone(), days: trainingDays(p), enabled: on });
      if (err) {
        setNote(err);
        return;
      }
      setReminder((r) => (r ? { ...r, time, enabled: on } : r));
      actions.setMeta({ reminder: { time, enabled: on } });
      if (on && !reminder?.enabled) {
        const ok = await sendTestPush();
        setNote(ok ? `You'll get a nudge at ${formatClock(time)} on training days, unless you've already trained.` : "Saved, but the test notification didn't arrive. It can take a minute.");
      } else if (!on) await disablePush();
    } finally {
      setBusy(false);
    }
  }

  async function backupNow() {
    setBusy(true);
    setNote(null);
    const r = await backupIfDue(true);
    setBusy(false);
    setNote(r === "ok" ? "Backed up just now." : r === "signed-out" ? "Your sign-in has expired. Sign in again to keep backing up." : r === "offline" ? "You're offline. It'll back up when you reconnect." : "Couldn't back up right now. Try again in a minute.");
  }

  async function exportFile() {
    await flushed();
    const text = toSnapshot(getData());
    const name = `amadora-${dayKey(Date.now())}.json`;
    const file = new File([text], name, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Amadora export" });
        return;
      }
    } catch {
      /* cancelled or unsupported: fall through to a download */
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function importFile(f: File) {
    try {
      const incoming = fromSnapshot(await f.text());
      const current = getData();
      const merged = merge(current, incoming);
      const added = merged.sessions.length - current.sessions.length;
      actions.replaceAll(merged);
      setImportMsg(added ? `Added ${added} workout${added === 1 ? "" : "s"}. Anything already here was left as it was.` : "Everything in that file was already here — nothing changed.");
    } catch (e) {
      setImportMsg((e as Error).message);
    }
    setSheet("import");
  }

  const signedIn = account && account !== "offline" ? account : null;
  const names = weekdayNames("short");
  const lastBackup = data.meta.lastBackupAt;

  return (
    <>
      <NavBar title="Settings" back={{ href: "/today", label: "Today" }} />
      <Page>
        <div className="theme-dark flex items-center gap-4 rounded-[var(--radius-card)] bg-hero p-5">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary text-title-2 text-on-primary">{p.name.charAt(0).toUpperCase()}</span>
          <div className="min-w-0">
            <p className="truncate text-title-3">{p.name}</p>
            <p className="truncate text-subhead text-label-2">{signedIn ? signedIn.email : "Not signed in — this phone only"}</p>
          </div>
        </div>

        <Section header="Your plan">
          <Row icon={User} title="About you" value={`${p.weightKg} kg`} onClick={() => setSheet("you")} chevron />
          <Row icon={Target} title="Goal" value={GOALS[p.goal].title} onClick={() => setSheet("goal")} chevron />
          <Row icon={CalendarDays} title="Schedule" value={SCHEDULES[p.schedule.preset].title} onClick={() => setSheet("schedule")} chevron />
          <Row
            icon={Timer}

            title="Session length"
            right={
              <div className="w-[7.5rem]">
                <Segmented label="Session length" value={p.minutes} onChange={(m: Minutes) => update({ minutes: m })} options={[{ value: 15, label: "15" }, { value: 25, label: "25" }, { value: 45, label: "45" }]} />
              </div>
            }
          />
          <Row icon={Dumbbell} tint="accent" title="Equipment" value={[p.bar && "Bar", p.dumbbells.length && "Dumbbells"].filter(Boolean).join(", ") || "Body weight"} onClick={() => setSheet("gear")} chevron />
          <Row icon={HeartPulse} title="Go easy on" value={p.problemAreas.length ? p.problemAreas.map((j) => JOINT_NAMES[j]).join(", ") : "Nothing"} onClick={() => setSheet("joints")} chevron />
        </Section>

        <Section footer="The strength check re-sets every level from a fresh max effort. It comes up every six weeks on its own.">
          <Row icon={Mic} title="Voice coach" right={<Toggle label="Voice coach" checked={p.voice} onChange={(v) => update({ voice: v })} />} />
          <Row
            icon={RotateCcw}
            tint="gray"
            title="Do a strength check now"
            onClick={() => {
              startTest();
              router.push("/workout");
            }}
            chevron
          />
        </Section>

        <Section
          header="Daily reminder"
          footer={
            !signedIn
              ? "Sign in to get reminders — the server needs to know where to send them."
              : support === "needs-install"
                ? "On iPhone, add Amadora to your Home Screen (Share → Add to Home Screen) and open it from there to turn on reminders."
                : support === "blocked"
                  ? "Notifications are blocked. Allow them for Amadora in your phone's settings."
                  : support === "unsupported"
                    ? "This browser can't show notifications."
                    : reminder && !reminder.available
                      ? "Reminders aren't set up on this server yet."
                      : `A gentle nudge on your training days (${trainingDays(p).map((d) => names[d]).join(", ")}). Skipped if you've already trained. Not an alarm.`
          }
        >
          <Row
            icon={Bell}
            tint="accent"
            title="Remind me to train"
            right={<Toggle label="Daily reminder" checked={!!reminder?.enabled} disabled={busy || !signedIn || support !== "ok" || !reminder?.available} onChange={(v) => setReminderOn(v)} />}
          />
          {reminder?.enabled ? (
            <label className="flex min-h-11 items-center justify-between gap-3 px-4">
              <span className="text-body">Time</span>
              <input
                type="time"
                value={reminder.time}
                onChange={(e) => e.target.value && setReminderOn(true, e.target.value)}
                className="bg-transparent text-right text-body text-accent-ink outline-none"
                aria-label="Reminder time"
              />
            </label>
          ) : null}
        </Section>

        <Section
          header="Backup"
          footer={
            signedIn
              ? "Once a day after you train, your whole history is compressed, encrypted and saved. Only your last two backups are kept."
              : "Your workouts live on this phone. Sign in with Google to back them up once a day and restore them on a new phone."
          }
        >
          {signedIn ? (
            <>
              <Row icon={CloudUpload} tint="accent" title="Back up now" subtitle={lastBackup ? `Last: ${dayKey(lastBackup) === today ? "today" : formatDayMonth(dayKey(lastBackup))}, ${formatTime(lastBackup)}` : "Not backed up yet"} onClick={backupNow} disabled={busy} />
              <Row
                icon={LogOut}
                tint="gray"
                title="Sign out"
                subtitle="Your workouts stay on this phone"
                onClick={() => {
                  actions.setMeta({ ownerId: undefined, ownerEmail: undefined });
                  void signOut({ callbackUrl: "/settings" });
                }}
              />
            </>
          ) : (
            <Row icon={CloudUpload} tint="accent" title={account === "offline" ? "You're offline" : "Sign in with Google"} onClick={() => signIn("google", { callbackUrl: "/settings?signedIn=1" })} disabled={account === "offline"} chevron />
          )}
        </Section>
        {note ? <p className="mt-2 rounded-[var(--radius-cell)] bg-accent-soft px-4 py-3 text-subhead text-label" role="status">{note}</p> : null}

        {signedIn ? <WatchSyncSettings /> : null}

        <Section header="Your data" footer="Export saves everything to one file. Import it on any phone to bring it back — importing the same file twice adds nothing.">
          <Row icon={Download} title="Export to a file" onClick={exportFile} />
          <Row icon={Upload} title="Import from a file" onClick={() => fileInput.current?.click()} />
        </Section>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
            e.target.value = "";
          }}
        />

        <Section>
          <Row icon={Trash2} tint="danger" title="Erase this phone" destructive onClick={() => setSheet("erase")} />
          {signedIn ? <Row icon={Trash2} tint="danger" title="Delete backup and account" destructive onClick={() => setSheet("delete")} /> : null}
        </Section>
        <div className="mt-8 flex flex-col items-center gap-2">
          <Logo size={22} />
          <p className="text-footnote text-label-2">Your data stays yours</p>
        </div>
      </Page>

      <AboutSheet open={sheet === "you"} onClose={() => setSheet(null)} p={p} onSave={update} />

      <Sheet open={sheet === "goal"} onClose={() => setSheet(null)} title="Goal">
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Goal">
          {(Object.keys(GOALS) as Goal[]).map((g) => (
            <Choice key={g} selected={p.goal === g} onClick={() => update({ goal: g })} title={GOALS[g].title} detail={GOALS[g].detail} />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "schedule"} onClose={() => setSheet(null)} title="Schedule">
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Schedule">
          {(Object.keys(SCHEDULES) as SchedulePreset[]).map((s) => (
            <Choice
              key={s}
              selected={p.schedule.preset === s}
              onClick={() => update({ schedule: { preset: s, days: s === "custom" ? (p.schedule.days.length ? p.schedule.days : [1, 3, 5]) : PRESET_DAYS[s as Exclude<SchedulePreset, "custom">] } })}
              title={SCHEDULES[s].title}
              detail={SCHEDULES[s].detail}
            />
          ))}
          {p.schedule.preset === "custom" ? (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <Pill
                  key={d}
                  on={p.schedule.days.includes(d)}
                  onClick={() => {
                    const days = p.schedule.days.includes(d) ? p.schedule.days.filter((x) => x !== d) : [...p.schedule.days, d];
                    if (days.length) update({ schedule: { preset: "custom", days: days.sort() } });
                  }}
                >
                  {names[d]}
                </Pill>
              ))}
            </div>
          ) : null}
        </div>
      </Sheet>

      <Sheet open={sheet === "gear"} onClose={() => setSheet(null)} title="Equipment">
        <Section>
          <Row title="Pull-up bar" right={<Toggle label="Pull-up bar" checked={p.bar} onChange={(v) => update({ bar: v })} />} />
          <Row title="Dumbbells" right={<Toggle label="Dumbbells" checked={p.dumbbells.length > 0} onChange={(v) => update({ dumbbells: v ? [5] : [] })} />} />
        </Section>
        {p.dumbbells.length ? (
          <Section header="Weights you have (each)">
            <div className="flex flex-wrap gap-2 p-3">
              {DUMBBELLS.map((w) => (
                <Pill
                  key={w}
                  on={p.dumbbells.includes(w)}
                  onClick={() => {
                    const ws = p.dumbbells.includes(w) ? p.dumbbells.filter((x) => x !== w) : [...p.dumbbells, w];
                    if (ws.length) update({ dumbbells: ws.sort((a, b) => a - b) });
                  }}
                >
                  {w} kg
                </Pill>
              ))}
            </div>
          </Section>
        ) : null}
      </Sheet>

      <Sheet open={sheet === "joints"} onClose={() => setSheet(null)} title="Go easy on">
        <p className="text-subhead text-label-2">Exercises that load these hard are left out or swapped for gentler ones.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {JOINTS.map((j: Joint) => (
            <Pill key={j} on={p.problemAreas.includes(j)} onClick={() => update({ problemAreas: p.problemAreas.includes(j) ? p.problemAreas.filter((x) => x !== j) : [...p.problemAreas, j] })}>
              {JOINT_NAMES[j]}
            </Pill>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "import"} onClose={() => setSheet(null)} title="Import">
        <p className="text-subhead text-label-2">{importMsg}</p>
        <Button className="mt-5" onClick={() => setSheet(null)}>
          OK
        </Button>
      </Sheet>

      <ConfirmSheet
        open={sheet === "erase"}
        onClose={() => setSheet(null)}
        title="Erase this phone?"
        body={signedIn ? "Every workout, setting and score is removed from this phone. Your backup stays on your account, so you can restore it by signing in again." : "Every workout, setting and score is removed from this phone. You're not signed in, so there's no backup — export a file first if you want to keep them."}
        confirm="Erase this phone"
        onConfirm={() => {
          actions.replaceAll(EMPTY);
          router.replace("/welcome");
        }}
      />
      <ConfirmSheet
        open={sheet === "delete"}
        onClose={() => setSheet(null)}
        title="Delete backup and account?"
        body="Your backups, reminder and account are deleted from the server for good. Workouts on this phone stay until you erase it."
        confirm="Delete for good"
        onConfirm={async () => {
          setSheet(null);
          const ok = await deleteAccount();
          if (ok) {
            actions.setMeta({ ownerId: undefined, ownerEmail: undefined, lastBackupAt: undefined, reminder: undefined });
            void signOut({ callbackUrl: "/settings" });
          } else setNote("Couldn't delete right now. Check your connection and try again.");
        }}
      />
    </>
  );
}

function AboutSheet({ open, onClose, p, onSave }: { open: boolean; onClose: () => void; p: Profile; onSave: (patch: Partial<Profile>) => void }) {
  const [name, setName] = useState(p.name);
  const [sex, setSex] = useState<Sex>(p.sex);
  const [weight, setWeight] = useState(p.weightKg);
  const [height, setHeight] = useState(p.heightCm ?? 170);
  return (
    <Sheet open={open} onClose={onClose} title="About you">
      <div className="flex flex-col gap-5">
        <TextField icon={UserRound} label="First name" value={name} onChange={(v) => setName(v.slice(0, 30))} placeholder="Your name" autoComplete="given-name" />
        <Segmented label="Sex" value={sex} onChange={setSex} options={[{ value: "male", label: "Male" }, { value: "female", label: "Female" }, { value: "unspecified", label: "Rather not" }]} />
        <div className="flex items-center justify-between rounded-[var(--radius-cell)] bg-surface px-4 py-3">
          <span className="text-body">Weight</span>
          <Stepper label="Weight" value={weight} onChange={setWeight} min={30} max={200} step={0.5} unit="kg" />
        </div>
        <div className="flex items-center justify-between rounded-[var(--radius-cell)] bg-surface px-4 py-3">
          <span className="text-body">Height</span>
          <Stepper label="Height" value={height} onChange={setHeight} min={120} max={220} unit="cm" />
        </div>
        <Button
          onClick={() => {
            onSave({ name: name.trim() || p.name, sex, heightCm: height });
            if (weight !== p.weightKg) actions.setWeight({ date: dayKey(Date.now()), kg: weight });
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </Sheet>
  );
}
