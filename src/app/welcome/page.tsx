"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { CloudDownload, Dumbbell, ShieldCheck, Timer, User } from "lucide-react";
import { Gate } from "@/components/app/gate";
import { NavBar, Page } from "@/components/ui/nav";
import { Logo } from "@/components/brand/logo";
import { Button, Choice, Pill, Segmented, Stepper, TextField, Toggle } from "@/components/ui/controls";
import { Row, Section } from "@/components/ui/list";
import { COPY, GOALS, SCHEDULES } from "@/lib/copy";
import { JOINTS, JOINT_NAMES, type Joint } from "@/lib/exercises/catalog";
import { PRESET_DAYS } from "@/lib/engine/plan";
import { formatDayMonth, weekdayNames } from "@/lib/dates";
import { actions, useStore } from "@/lib/store/store";
import type { Goal, Minutes, Profile, SchedulePreset, Sex } from "@/lib/store/types";
import { backupInfo, fetchBackup, getAccount, type Account, type BackupInfo } from "@/lib/sync/client";
import { startTest } from "@/lib/workout/start";
import { cn } from "@/lib/cn";

const DUMBBELLS = [1, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12, 12.5, 15, 17.5, 20, 22.5, 25];
const STEPS = ["intro", "account", "you", "goal", "gear", "schedule", "length", "joints", "ready"] as const;
type Step = (typeof STEPS)[number];

export default function WelcomePage() {
  return (
    <Gate needsProfile={false}>
      <Suspense>
        <Welcome />
      </Suspense>
    </Gate>
  );
}

function Welcome() {
  const router = useRouter();
  const params = useSearchParams();
  const { data } = useStore();
  const [step, setStep] = useState<Step>(params.get("signedIn") ? "account" : "intro");
  const [account, setAccount] = useState<Account | "offline" | undefined>(undefined);
  const [backup, setBackup] = useState<BackupInfo | null | undefined>(undefined);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [sex, setSex] = useState<Sex>("male");
  const [weight, setWeight] = useState(70);
  const [height, setHeight] = useState(170);
  const [goal, setGoal] = useState<Goal>("healthy");
  const [bar, setBar] = useState(false);
  const [hasDb, setHasDb] = useState(false);
  const [dumbbells, setDumbbells] = useState<number[]>([]);
  const [preset, setPreset] = useState<SchedulePreset>("daily");
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [minutes, setMinutes] = useState<Minutes>(25);
  const [joints, setJoints] = useState<Joint[]>([]);
  const [voice, setVoice] = useState(true);

  // Already set up on this phone: nothing to do here (unless we're the ones who just set it up).
  const leaving = useRef(false);
  useEffect(() => {
    if (data.profile && !leaving.current) router.replace("/today");
  }, [data.profile, router]);

  useEffect(() => {
    if (step !== "account") return;
    let cancelled = false;
    (async () => {
      const a = await getAccount();
      if (cancelled) return;
      setAccount(a);
      if (a && a !== "offline") {
        actions.setMeta({ ownerId: a.id, ownerEmail: a.email, skippedSignIn: false });
        if (!name && a.name) setName(a.name.split(" ")[0]);
        setBackup(await backupInfo());
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const idx = STEPS.indexOf(step);
  const next = () => setStep(STEPS[Math.min(STEPS.length - 1, idx + 1)]);
  const back = () => setStep(STEPS[Math.max(0, idx - 1)]);
  const names = useMemo(() => weekdayNames("short"), []);

  async function restore() {
    setBusy(true);
    setRestoreError(null);
    try {
      const restored = await fetchBackup();
      leaving.current = true;
      const a = account && account !== "offline" ? account : null;
      actions.replaceAll({ ...restored, meta: { ...restored.meta, ownerId: a?.id, ownerEmail: a?.email, lastBackupAt: Date.now() } });
      router.replace("/today");
    } catch (e) {
      setRestoreError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function finish(withTest: boolean) {
    leaving.current = true;
    const profile: Profile = {
      name: name.trim() || "Friend",
      sex,
      weightKg: weight,
      heightCm: height,
      goal,
      bar,
      dumbbells: hasDb ? [...dumbbells].sort((a, b) => a - b) : [],
      schedule: { preset, days: preset === "custom" ? [...days].sort() : PRESET_DAYS[preset as Exclude<SchedulePreset, "custom">] },
      minutes,
      problemAreas: joints,
      voice,
      createdAt: Date.now(),
    };
    actions.setProfile(profile);
    if (withTest) {
      startTest();
      router.replace("/workout");
    } else router.replace("/today");
  }

  const canContinue: Record<Step, boolean> = {
    intro: true,
    account: true,
    you: name.trim().length > 0,
    goal: true,
    gear: !hasDb || dumbbells.length > 0,
    schedule: preset !== "custom" || days.length > 0,
    length: true,
    joints: true,
    ready: true,
  };

  const titles: Record<Step, string> = {
    intro: "Amadora",
    account: "Back up your progress",
    you: "About you",
    goal: "Your goal",
    gear: "What you have",
    schedule: "When you train",
    length: "Session length",
    joints: "Anything to go easy on?",
    ready: "You're set",
  };

  return (
    <div className={cn("min-h-dvh bg-canvas", step === "intro" && "theme-dark")}>
      {step === "intro" ? null : <NavBar title={titles[step]} back={{ label: "previous step" }} onBack={back} />}
      <Page>
        {step !== "intro" ? (
          <div className="mb-4 flex gap-1" aria-label={`Step ${idx} of ${STEPS.length - 1}`}>
            {STEPS.slice(1).map((s, i) => (
              <span key={s} className={cn("h-1.5 flex-1 rounded-full", i < idx ? "bg-primary" : "bg-fill-2")} />
            ))}
          </div>
        ) : null}

        {step === "intro" ? (
          <div className="pt-safe -mx-4 flex min-h-dvh flex-col px-6">
            <div className="flex flex-1 items-center justify-center pt-10">
              <Logo layout="stacked" size={30} />
            </div>
            <h2 className="text-display">
              {COPY.heroLine1}
              <br />
              <span className="text-accent-ink">{COPY.heroLine2}</span>
            </h2>
            <p className="mt-4 text-body text-label-2">{COPY.heroBody}</p>
            <div className="pb-safe flex flex-col gap-1 pt-8 pb-6">
              <Button onClick={next} arrow>
                Get started
              </Button>
              <p className="mt-3 text-center text-subhead text-label-2">
                Used Amadora on another phone?{" "}
                <button type="button" className="font-semibold text-accent-ink" onClick={next}>
                  Restore
                </button>
              </p>
            </div>
          </div>
        ) : null}

        {step === "account" ? (
          <div>
            <p className="text-body text-label-2">{COPY.signInWhy}</p>
            <Section className="mt-5" footer="Only your workouts are backed up, encrypted. Nothing is shared or sold, and you can delete it any time in Settings.">
              <Row icon={ShieldCheck} tint="accent" title="Backed up once a day" subtitle="Automatically, after your workout" />
              <Row icon={CloudDownload} tint="accent" title="Restore on a new phone" subtitle="Sign in again and everything returns" />
            </Section>
            <div className="mt-6 flex flex-col gap-2">
              {account === undefined && params.get("signedIn") ? (
                <p className="py-3 text-center text-subhead text-label-2">Checking your account…</p>
              ) : account && account !== "offline" ? (
                <>
                  <p className="rounded-[var(--radius-cell)] bg-accent-soft px-4 py-3 text-subhead text-accent-ink">✓ Signed in as {account.email}</p>
                  {backup && backup.exists ? (
                    <div className="mt-2 rounded-[var(--radius-cell)] bg-surface p-4">
                      <p className="text-headline">Welcome back</p>
                      <p className="mt-1 text-subhead text-label-2">
                        There&apos;s a backup from {formatDayMonth(new Date(backup.at).toISOString().slice(0, 10))} with {backup.sessions} workouts.
                      </p>
                      {restoreError ? <p className="mt-2 text-subhead text-danger">{restoreError}</p> : null}
                      <Button className="mt-3" onClick={restore} disabled={busy}>
                        {busy ? "Restoring…" : "Restore my history"}
                      </Button>
                      <Button className="mt-1" variant="plain" onClick={next}>
                        Start fresh instead
                      </Button>
                    </div>
                  ) : (
                    <Button onClick={next}>Continue</Button>
                  )}
                </>
              ) : (
                <>
                  <Button onClick={() => signIn("google", { callbackUrl: "/welcome?signedIn=1" })} arrow>
                    Continue with Google
                  </Button>
                  {account === "offline" ? <p className="text-center text-subhead text-label-2">You&apos;re offline — you can sign in later from Settings.</p> : null}
                  <Button
                    variant="plain"
                    onClick={() => {
                      actions.setMeta({ skippedSignIn: true });
                      next();
                    }}
                  >
                    {COPY.signInSkip}
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}

        {step === "you" ? (
          <div className="flex flex-col gap-6">
            <div>
              <p className="px-1 pb-2 text-subhead font-semibold">First name</p>
              <TextField icon={User} label="First name" value={name} onChange={(v) => setName(v.slice(0, 30))} autoComplete="given-name" placeholder="Your name" />
            </div>
            <div>
              <p className="px-1 pb-2 text-subhead font-semibold">Sex</p>
              <Segmented
                label="Sex"
                value={sex}
                onChange={setSex}
                options={[
                  { value: "male", label: "Male" },
                  { value: "female", label: "Female" },
                  { value: "unspecified", label: "Rather not" },
                ]}
              />
              <p className="px-4 pt-1.5 text-footnote text-label-2">Only used to compare your strength with the right standards.</p>
            </div>
            <div className="rounded-[var(--radius-cell)] bg-surface p-4">
              <p className="text-headline">Body weight</p>
              <p className="text-subhead text-label-2">Strength scores are relative to it.</p>
              <div className="mt-3 flex justify-center">
                <Stepper label="Body weight" value={weight} onChange={setWeight} min={30} max={200} step={0.5} unit="kg" size="lg" />
              </div>
            </div>
            <div className="rounded-[var(--radius-cell)] bg-surface p-4">
              <p className="text-headline">Height</p>
              <div className="mt-3 flex justify-center">
                <Stepper label="Height" value={height} onChange={setHeight} min={120} max={220} unit="cm" />
              </div>
            </div>
          </div>
        ) : null}

        {step === "goal" ? (
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Goal">
            {(Object.keys(GOALS) as Goal[]).map((g) => (
              <Choice key={g} selected={goal === g} onClick={() => setGoal(g)} title={GOALS[g].title} detail={GOALS[g].detail} />
            ))}
            <p className="px-4 pt-2 text-footnote text-label-2">Whatever you pick, every set stops with 2–3 good reps left. Steady, never to the limit.</p>
          </div>
        ) : null}

        {step === "gear" ? (
          <div>
            <Section footer="A chair, a wall, a table and the floor are assumed — most exercises need nothing else.">
              <Row title="Pull-up bar" subtitle="Doorway or wall-mounted" right={<Toggle label="Pull-up bar" checked={bar} onChange={setBar} />} />
              <Row title="Dumbbells" subtitle="Fixed or adjustable" right={<Toggle label="Dumbbells" checked={hasDb} onChange={setHasDb} />} />
            </Section>
            {hasDb ? (
              <Section header="Weights you have (each dumbbell)" footer="Pick every weight you can set them to. The plan moves up one when a set gets easy.">
                <div className="flex flex-wrap gap-2 p-3">
                  {DUMBBELLS.map((w) => (
                    <Pill key={w} on={dumbbells.includes(w)} onClick={() => setDumbbells((d) => (d.includes(w) ? d.filter((x) => x !== w) : [...d, w]))}>
                      {w} kg
                    </Pill>
                  ))}
                </div>
              </Section>
            ) : null}
          </div>
        ) : null}

        {step === "schedule" ? (
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Schedule">
            {(Object.keys(SCHEDULES) as SchedulePreset[]).map((p) => (
              <Choice key={p} selected={preset === p} onClick={() => setPreset(p)} title={SCHEDULES[p].title} detail={SCHEDULES[p].detail} />
            ))}
            {preset === "custom" ? (
              <div className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Training days">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <Pill key={d} on={days.includes(d)} onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))} label={names[d]}>
                    {names[d]}
                  </Pill>
                ))}
              </div>
            ) : null}
            <p className="px-4 pt-2 text-footnote text-label-2">You can change this any time. A missed day doesn&apos;t skip a workout: the plan picks up where you left off.</p>
          </div>
        ) : null}

        {step === "length" ? (
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Session length">
            {([15, 25, 45] as Minutes[]).map((m) => (
              <Choice
                key={m}
                selected={minutes === m}
                onClick={() => setMinutes(m)}
                icon={<Timer className="size-6 text-accent-ink" aria-hidden />}
                title={m === 25 ? "20–30 minutes" : `${m} minutes`}
                detail={m === 15 ? "Short and sweet — easy to never skip" : m === 25 ? "The sweet spot for most days" : "Room for more sets and exercises"}
              />
            ))}
            <p className="px-4 pt-2 text-footnote text-label-2">Short on time one day? You can shrink just that day&apos;s session.</p>
          </div>
        ) : null}

        {step === "joints" ? (
          <div>
            <p className="text-body text-label-2">Exercises that load these hard are left out or swapped for gentler ones.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {JOINTS.map((j) => (
                <Pill key={j} on={joints.includes(j)} onClick={() => setJoints((x) => (x.includes(j) ? x.filter((y) => y !== j) : [...x, j]))}>
                  {JOINT_NAMES[j]}
                </Pill>
              ))}
            </div>
            <Section className="mt-6" footer="Speaks rep counts and what's next, on the phone itself. Works offline.">
              <Row title="Voice coach" right={<Toggle label="Voice coach" checked={voice} onChange={setVoice} />} />
            </Section>
            <p className="mt-6 px-4 text-footnote text-label-2">
              Amadora isn&apos;t medical advice. If you have an injury or a health condition, check with a doctor before starting, and stop any exercise that causes pain.
            </p>
          </div>
        ) : null}

        {step === "ready" ? (
          <div>
            <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-surface p-5">
              <Dumbbell className="size-8 text-accent-ink" aria-hidden />
              <p className="mt-3 text-title-3">Start with a strength check</p>
              <p className="mt-1 text-subhead text-label-2">{COPY.testIntro} About 10 minutes, and it sets the right starting level for every exercise.</p>
            </div>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={() => finish(true)} arrow>
                Do the strength check
              </Button>
              <Button variant="plain" onClick={() => finish(false)}>
                Skip — start gently instead
              </Button>
            </div>
          </div>
        ) : null}

        {step !== "intro" && step !== "account" && step !== "ready" ? (
          <div className="pb-safe sticky bottom-0 mt-8 bg-gradient-to-t from-canvas from-70% to-transparent pt-4 pb-4">
            <Button onClick={next} disabled={!canContinue[step]} arrow>
              Continue
            </Button>
          </div>
        ) : null}
      </Page>
    </div>
  );
}
