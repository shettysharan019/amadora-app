# Amadora — On-phone data

Everything about a person's training lives in the phone's IndexedDB, mirrored in memory while the
app runs. The server sees it in readable form only for the owner (`HEALTH_OWNER_EMAIL`), as a copy
rebuilt from each backup ([arch-health.md](./arch-health.md)). The phone stays the source of truth.

> Related: [arch-overview.md](./arch-overview.md) · [arch-backup.md](./arch-backup.md) (where snapshots go) ·
> [arch-training-engine.md](./arch-training-engine.md) (what's derived from it)

---

## 1. The shape

```
Data (src/lib/store/types.ts)
├── profile      name, sex, weight, goal, gear, schedule, minutes, problem joints, voice
├── sessions[]   one per workout: date, kind, rotation slot, readiness, entries[]
│                  entry: exerciseId, sets[{reps|seconds, kg?, feel}], target?, swappedFrom?, circuit?
├── weights[]    body-weight log
├── avoid{}      exercises benched after "This hurts", until a date
└── meta         Google owner id, last backup time, reminder, recaps seen

IndexedDB "amadora"            in memory (store.ts)
├── kv: profile, weights,      ⇄  one immutable State { ready, data, active, error }
│   avoid, meta, active            useStore() → re-render; actions.* → change
└── sessions: one row each
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Types and the empty value | `src/lib/store/types.ts` |
| IndexedDB access | `src/lib/store/idb.ts` |
| Memory state, actions, write queue | `src/lib/store/store.ts` |
| Export / import / backup format | `src/lib/store/snapshot.ts` |
| The workout in progress | `src/lib/workout/active.ts` (saved under `kv.active`) |

## 3. How it behaves

- **Facts only.** A session stores what was done and how it felt — never the level it implied or
  the score it produced. The engine replays history to derive those, so editing an old workout
  fixes everything downstream. A replay of a few hundred sessions takes a millisecond or two.
- **Memory first, disk after.** `actions.*` replace the in-memory state and re-render
  immediately, then queue the IndexedDB write. A failed write shows a banner ("Couldn't save to
  this phone…") but never blocks a tap.
- **Persistent storage.** On load the app calls `navigator.storage.persist()`, so the browser
  won't evict it under disk pressure. Home Screen apps on iOS are also exempt from Safari's
  7-day storage cap.
- **One session row per workout.** Saving a workout writes one small row, not the whole history.
- **The workout in progress survives a closed app.** `active` is saved after every set; opening
  the app shows "Resume".
- **Size.** ~3 KB per workout: five years of daily training is ~5 MB, ~0.5 MB gzipped.

## 4. Snapshots

One format for the export file and the backup: `{ app: "amadora", version, exportedAt, data }`.
`fromSnapshot` validates with zod and throws a sentence a person can act on. `merge` adds sessions
by id and keeps this phone's profile, so importing the same file twice adds nothing.

## 5. Adding a field

1. Add it to `types.ts` as **optional**, so old snapshots and backups still load.
2. Add it to the zod schema in `snapshot.ts`.
3. Extend `snapshot.test.ts` so the round-trip covers it.
4. If it's derivable from existing data, don't store it — derive it.
