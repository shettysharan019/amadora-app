"use client";

/**
 * The app's single source of truth while it runs: all data in memory, mirrored to IndexedDB.
 * A change updates memory and re-renders at once; the disk write is queued behind it and never
 * awaited by the UI, so a tap never waits on storage. See docs/arch-data.md.
 */
import { useSyncExternalStore } from "react";
import * as idb from "./idb";
import { EMPTY, type Avoid, type Data, type Meta, type Profile, type SessionLog, type WeightEntry } from "./types";
import type { Active } from "@/lib/workout/active";

type State = { ready: boolean; data: Data; active: Active | null; error: string | null };

let state: State = { ready: false, data: EMPTY, active: null, error: null };
const listeners = new Set<() => void>();
let queue: Promise<unknown> = Promise.resolve();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

/** Queue a disk write after the ones before it. Failures are reported, never thrown at the UI. */
function write(job: () => Promise<unknown>) {
  queue = queue.then(job).catch((e) => {
    console.error("save failed", e);
    set({ error: "Couldn't save to this phone. Free up some space and try again." });
  });
}

let loading: Promise<void> | null = null;

export function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const { kv, sessions } = await idb.getAll();
      set({
        ready: true,
        data: {
          version: 1,
          profile: kv.profile as Profile | undefined,
          sessions: (sessions as SessionLog[]).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt),
          weights: (kv.weights as WeightEntry[] | undefined) ?? [],
          avoid: (kv.avoid as Record<string, Avoid> | undefined) ?? {},
          meta: (kv.meta as Meta | undefined) ?? {},
        },
        active: (kv.active as Active | undefined) ?? null,
      });
      void idb.persist();
    } catch (e) {
      console.error(e);
      set({ ready: true, error: "This browser won't let Amadora save. Private browsing blocks it — open it normally." });
    }
  })();
  return loading;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const serverState: State = { ready: false, data: EMPTY, active: null, error: null };

/** The whole store. Derive what you need with `useMemo` on `data`. */
export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}

export const getData = () => state.data;
export const getActive = () => state.active;

function setData(data: Data) {
  set({ data });
}

const bySession = (a: SessionLog, b: SessionLog) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt;

export const actions = {
  setProfile(profile: Profile) {
    setData({ ...state.data, profile });
    write(() => idb.putKv("profile", profile));
  },
  saveSession(s: SessionLog) {
    const sessions = [...state.data.sessions.filter((x) => x.id !== s.id), s].sort(bySession);
    setData({ ...state.data, sessions });
    write(() => idb.putSession(s));
  },
  deleteSession(id: string) {
    setData({ ...state.data, sessions: state.data.sessions.filter((x) => x.id !== id) });
    write(() => idb.deleteSession(id));
  },
  setWeight(entry: WeightEntry) {
    const weights = [...state.data.weights.filter((w) => w.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date));
    const profile = state.data.profile ? { ...state.data.profile, weightKg: weights[weights.length - 1].kg } : undefined;
    setData({ ...state.data, weights, profile });
    write(async () => {
      await idb.putKv("weights", weights);
      if (profile) await idb.putKv("profile", profile);
    });
  },
  setAvoid(id: string, value: Avoid | null) {
    const avoid = { ...state.data.avoid };
    if (value) avoid[id] = value;
    else delete avoid[id];
    setData({ ...state.data, avoid });
    write(() => idb.putKv("avoid", avoid));
  },
  setMeta(patch: Partial<Meta>) {
    const meta = { ...state.data.meta, ...patch };
    setData({ ...state.data, meta });
    write(() => idb.putKv("meta", meta));
  },
  setActive(active: Active | null) {
    set({ active });
    write(() => idb.putKv("active", active ?? undefined));
  },
  /** Restore, import or reset: everything replaced in one transaction. */
  replaceAll(data: Data) {
    set({ data: { ...data, sessions: [...data.sessions].sort(bySession) }, active: null });
    write(() => idb.replaceAll({ profile: data.profile, weights: data.weights, avoid: data.avoid, meta: data.meta }, data.sessions));
  },
  dismissError() {
    set({ error: null });
  },
};

/** Resolves once every queued write has reached the disk (before a backup or export). */
export const flushed = () => queue;
