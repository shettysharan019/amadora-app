<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# Amadora — invariants

Read `docs/arch-overview.md` first. Use the skills in `.claude/skills/` — `design-consistency`
before UI work, `document-change` before committing a capability, `commit-changes` before any commit.

1. **Workouts live on the phone.** The server stores only: the Google account row, the two latest
   sealed backups, push endpoints and the reminder time. Never add a table, column or log line
   that holds workout data in readable form.
2. **Store facts, derive everything else.** `Data` (`src/lib/store/types.ts`) holds what was done
   and felt. Levels, scores, plans, streaks and charts are recomputed from it. Editing or deleting
   an old workout must re-derive correctly — never cache a derived value in `Data`.
3. **Taps never wait on disk.** Change data only through `actions` in `src/lib/store/store.ts`
   (memory first, IndexedDB write queued). Never `await` an IndexedDB write from UI code.
4. **Snapshots round-trip and re-import is harmless.** Anything added to `Data` is optional, is in
   the zod schema in `src/lib/store/snapshot.ts`, and is covered by `snapshot.test.ts`. Import
   merges by session id.
5. **Exercise ids are permanent.** Every saved workout and backup refers to them. Rename the
   `name`, never the `id`. Every exercise has a figure in `src/lib/figures/motions.ts` (tested).
6. **Every set leaves reps in reserve.** The engine's rep and time ranges, and the progression
   rule, are built so a set ends 2–3 reps short of failure. Don't add "to failure" or AMRAP work
   outside the strength check.
7. **Neon wakes rarely.** No per-minute polling of the database. Reminders fire from per-person
   cron-job.org jobs; backups are one call per person per day.
8. **Every date is a phone-calendar day key through `src/lib/dates.ts`.** Never a bare
   `toLocaleString`, never UTC dates for "today".
9. **Push payloads carry no workout data** — lock screens are public.
