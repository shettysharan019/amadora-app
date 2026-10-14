"use client";

/**
 * The voice coach and beeps, all on the phone: the browser's own speech voices (no network)
 * and Web Audio tones. iOS only allows sound after a tap, so `unlock()` runs from the Start
 * button. A wake lock keeps the screen on while a workout runs.
 */

let ctx: AudioContext | null = null;
let enabled = true;

export function setVoice(on: boolean) {
  enabled = on;
  if (!on) window.speechSynthesis?.cancel();
}

/** Call from a tap: creates the audio context and primes speech so later cues can play. */
export function unlock() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    if (enabled && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }
  } catch {
    /* sound is a bonus, never a blocker */
  }
}

let voice: SpeechSynthesisVoice | null | undefined;
function pickVoice() {
  if (voice !== undefined || !window.speechSynthesis) return voice ?? null;
  const vs = window.speechSynthesis.getVoices();
  if (!vs.length) return null;
  const lang = navigator.language.slice(0, 2);
  voice = vs.find((v) => v.lang.startsWith(lang) && /Samantha|Daniel|Karen|Google/.test(v.name)) ?? vs.find((v) => v.lang.startsWith(lang)) ?? null;
  return voice;
}

/** Say something now, cutting off whatever was being said. */
export function say(text: string, opts: { queue?: boolean } = {}) {
  if (!enabled || typeof window === "undefined" || !window.speechSynthesis) return;
  try {
    if (!opts.queue) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    const v = pickVoice();
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

/** A short tone. `high` for "go", low for the countdown. */
export function beep(high = false, ms = 140) {
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = high ? 1046 : 784;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + ms / 1000 + 0.02);
  } catch {
    /* ignore */
  }
}

let lock: WakeLockSentinel | null = null;

export async function keepAwake(on: boolean) {
  try {
    if (on && !lock && "wakeLock" in navigator) {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => (lock = null));
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch {
    /* not supported, or the page is hidden */
  }
}
