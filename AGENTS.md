<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Amadora — invariants

Read `docs/arch-overview.md` first (and `docs/arch-health.md` before touching workouts on the server or watch data). Use the skills in `.claude/skills/` — `design-consistency`
before UI work, `document-change` before committing a capability, `commit-changes` before any commit.

1. **The phone is the source of truth; the server mirrors only the owner's workouts.** The phone
   holds every workout and works offline. The server stores: the Google account row, the two latest
   sealed backups, push endpoints, the reminder time and — for the one account in
   `HEALTH_OWNER_EMAIL` only — a readable copy of each workout in `sessions`, rebuilt from the
   snapshot the backup already sends (`src/lib/server/mirror.ts`). Any other account's workouts
   never reach the server readably. No log line ever holds workout or health values.
   See `docs/arch-health.md`.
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
   cron-job.org jobs; backups are one call per person per day (plus one per finished, edited or
   deleted workout). The Today watch card asks the server once a day after 07:15 and when "Sync
   now" is tapped; HC Webhook posts once a day at 07:00. No server cron for health data.
8. **Every date is a phone-calendar day key through `src/lib/dates.ts`.** Never a bare
   `toLocaleString`, never UTC dates for "today".
9. **Push payloads carry no workout data** — lock screens are public.
10. **`health.*` and `mcp_auth.*` belong to `../health-pipeline`.** They share Amadora's Neon
    database but have their own migrator and roles. Drizzle is scoped to `public`
    (`schemaFilter` in `drizzle.config.ts`) and uses `db:generate` + `db:migrate`, never `push`.
    Changing `sessions` means updating health-pipeline's `test/fixtures/amadora-tables.sql` and
    its queries in the same change.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
