/**
 * Product copy in one place. Voice: plain, warm, direct — say what happened, then what to do.
 * Exercise names and cues live with the exercises (src/lib/exercises/catalog.ts).
 */
import type { Feel, Goal, SchedulePreset } from "@/lib/store/types";

export const APP_NAME = "Amadora";

export const GOALS: Record<Goal, { title: string; detail: string }> = {
  healthy: { title: "Consistent & healthy", detail: "Balanced strength, mobility and steady progress. Never to the limit." },
  muscle: { title: "Build muscle", detail: "More sets, slower reps, a little more volume each week." },
  conditioning: { title: "Lose fat & get fitter", detail: "Shorter rests, circuits and more conditioning days." },
};

export const SCHEDULES: Record<SchedulePreset, { title: string; detail: string }> = {
  daily: { title: "Every day", detail: "Strength, easy and recovery days rotate, so something every day without overdoing it." },
  weekdays: { title: "Weekdays", detail: "Monday to Friday, weekends off." },
  four: { title: "4 days a week", detail: "Upper and lower body, twice each." },
  three: { title: "3 days a week", detail: "Full body, alternating two workouts." },
  custom: { title: "Pick my days", detail: "Choose exactly which days you train." },
};

export const FEELS: Record<Exclude<Feel, "max">, { title: string; detail: string }> = {
  easy: { title: "Too easy", detail: "Could have done 4+ more" },
  right: { title: "Just right", detail: "2–3 good reps left" },
  hard: { title: "Couldn't finish", detail: "Stopped short of the target" },
};

export const SLEEP = ["Rough night", "Okay", "Slept well"] as const;
export const SORENESS = ["Fresh", "A bit sore", "Very sore"] as const;

export function greeting(hour: number): string {
  if (hour < 0) return "Hello,";
  if (hour < 12) return "Good morning,";
  if (hour < 17) return "Good afternoon,";
  return "Good evening,";
}

export const COPY = {
  tagline: "Train at home, a little every day.",
  heroLine1: "Stronger habits,",
  heroLine2: "happier you.",
  heroBody: "A daily plan that grows with you, a figure to follow for every move, and your progress in one place. Everything stays on your phone.",
  homeSubtitle: "Small steps. Big changes.",
  welcomeBody: "A daily plan that grows with you, a figure to follow for every move, and your progress in one place. Everything stays on your phone.",
  signInWhy: "Sign in so your history is backed up every day. On a new phone, sign in again and it all comes back.",
  signInSkip: "Not now",
  restDayTitle: "Rest day",
  restDayBody: "Rest is when you get stronger. A short stretch is welcome if you feel like moving.",
  doneTodayTitle: "Done for today",
  doneTodayBody: "That's today's session in the bag. See you tomorrow.",
  lightNote: "Lighter today: one set less on each exercise.",
  easySwapNote: "Easy day instead: gentle movement today, and tomorrow brings the session that was due.",
  hurtsTitle: "Something hurt?",
  hurtsBody: "Stop now. We'll swap to an easier version that works the same muscles, and leave this one out for a week.",
  hurtsNoSwap: "There's no easier version to swap to, so we'll skip the rest of this exercise and leave it out for a week.",
  testIntro: "Four short efforts to find your starting point. Do each until your form starts to slip, not until you collapse.",
  offlineBackup: "You're offline. Your workouts are safe on this phone and will back up when you reconnect.",
  saveFailed: "Couldn't save to this phone. Free up some space and try again.",
} as const;
