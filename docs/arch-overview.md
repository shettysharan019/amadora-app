# Amadora — Architecture overview

Amadora is a daily home-workout coach for a person and a few friends. Each day it builds a plan
from the person's levels, guides them through it with an animated figure, collects how each set
felt, and adjusts. It is a Next.js Progressive Web App whose data lives on the phone. For the
owner, workouts are also mirrored to the server next to their watch data, so Claude can read both.

> Related: [arch-data.md](./arch-data.md) (the on-phone store and snapshots) ·
> [arch-backup.md](./arch-backup.md) (sign-in, daily backup, reminders) ·
> [arch-health.md](./arch-health.md) (the owner's workouts on the server, watch data, Sync now) ·
> [arch-training-engine.md](./arch-training-engine.md) (plans and progression) ·
> [arch-strength-score.md](./arch-strength-score.md) (how scores are computed) ·
> [arch-figures.md](./arch-figures.md) (the animated figures) ·
> [design-system.md](./design-system.md)

---

## 1. The shape

```
 phone (installed PWA)                                      Vercel (sin1)            storage
┌───────────────────────────────────────────┐   HTTPS   ┌────────────────────┐
│ static pages (all prerendered)            │──────────▶│ /api/auth  (Google) │──▶ Neon Postgres
│ store.ts ── memory ⇄ IndexedDB (the copy) │           │ /api/backup  (1/day)│     users, backups (sealed),
│                                           │           │ /api/health/summary │     sessions (owner), health.*
│ engine/  plan · progression · scores      │           │ /api/push, reminder │     push_subscriptions, reminders
│ figures/ rig + motions → <Figure>         │           │ /api/cron/remind    │◀── cron-job.org (one job/person)
│ sw.js    offline shell + push             │◀── push ──│                     │
└───────────────────────────────────────────┘           └────────────────────┘
```

Nothing a workout needs is on the network: pages, exercises, figures and the engine ship with
the app, and the service worker caches them. The server is for backup, reminders and the owner's
watch data. `health.*` is filled by `../health-pipeline`, which also serves Claude.

## 2. Stack

| Concern | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript | Same stack as Squad; one codebase for iOS and Android |
| Styling | Tailwind CSS 4, tokens in `src/app/globals.css` | The Amadora brand system (blue, black, Inter); see `design-system.md` |
| Fonts | Inter (UI) + Outfit (wordmark) via `@fontsource-variable` | Self-hosted, so they work offline |
| Logo | Traced vector in `src/lib/brand/logo-paths.ts` | Sharp at any size, recolours per background; icons render from it |
| On-phone data | IndexedDB behind an in-memory store | Instant, offline; ~5 MB for five years of training |
| Auth | Auth.js v5, Google only, JWT sessions (90 days) | Only to find your backup on a new phone |
| Database | Neon Postgres + Drizzle (HTTP driver) | Two sealed backups per person; sleeps between calls |
| Backup crypto | AES-256-GCM, key in `BACKUP_KEY` | A database leak shows nothing |
| Push | Web Push (VAPID) via `web-push` | iOS 16.4+ once installed, Android, desktop |
| Schedules | cron-job.org, one job per person | Exact minute, free, and Neon only wakes when due |
| Charts | Hand-built SVG | Small, offline, matches the dataviz rules |
| Watch data | `../health-pipeline` (HC Webhook ingest + MCP server) in the same Neon database | One place for workouts, sleep and heart rate; Claude reads it read-only |
| Tests | Vitest | Engine, snapshot and crypto |

## 3. Directory map

| Path | Owns |
| --- | --- |
| `src/app/(tabs)/` | Today, History, Progress, Exercises — the tab-bar screens |
| `src/app/welcome/` | Onboarding (sign-in first, so a new phone can restore) |
| `src/app/workout/` | The follow-along player and the finish summary |
| `src/app/session/`, `src/app/log/` | View/edit a workout; log one by hand |
| `src/app/exercise/`, `src/app/settings/` | Exercise detail; settings, backup, export/import |
| `src/app/api/` | Auth, backup, push, reminder, cron, account deletion |
| `src/lib/exercises/catalog.ts` | Every exercise, muscle weights, joint stress, ladders |
| `src/lib/engine/` | `rx` (ranges and rules), `plan`, `progression`, `scores`, `insights` |
| `src/lib/workout/` | The in-progress workout (`active.ts`), voice and beeps (`coach.ts`) |
| `src/lib/figures/` | The skeleton rig, every exercise's keyframes, SVG drawing |
| `src/lib/body/shapes.ts` | Body-map silhouettes and muscle shapes |
| `src/lib/store/` | Types, IndexedDB, the store, snapshot format |
| `src/lib/sync/client.ts` | Every call from the phone to the server (backup, push, reminder) |
| `src/lib/health/` | Watch card: summary shape, HC Webhook trigger, local settings |
| `src/lib/server/` | Schema, Neon client, sealing, push sending, cron-job.org, the owner's session mirror, the watch card query |
| `src/components/` | UI primitives, the logo (`brand/`), figure, body map, charts, workout pieces |
| `public/sw.js` | Offline cache and push |
| `scripts/` | Figure contact sheet, body map render, icon generator (from the logo) |

## 4. Environment

All optional: without them the app runs fully on the phone with backup and reminders off.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string |
| `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google sign-in |
| `BACKUP_KEY` | 32-byte base64 key that seals backups |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push |
| `CRONJOB_API_KEY` | Creates each person's reminder job at cron-job.org |
| `CRON_SECRET` | Bearer token cron-job.org sends to `/api/cron/remind` |
| `APP_URL` | Public URL the reminder jobs call |
| `HEALTH_OWNER_EMAIL` | The one account whose workouts are mirrored and who sees the watch card |

## 5. Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Local server |
| `npm run verify` | Lint, typecheck, unit tests, production build |
| `npm run db:generate` / `db:migrate` | New migration from the schema / apply it |
| `npm run figures` / `body` / `icons` | Render figures, body map, app icons |

## 6. Limits, honestly

- **No Apple Health.** A web app can't read HealthKit. Planned options are in `arch-backup.md`.
  Android watch data comes in through Health Connect and HC Webhook (`arch-health.md`).
- **"Sync now" can't reach the watch.** It starts HC Webhook on the phone. Huawei Health and
  Health Sync move data on their own schedule.
- **A lost phone loses what happened since the last backup** — at most the session in progress,
  since a backup runs right after each workout.
- **Backups only run while the app is open.** iPhone web apps can't run in the background.
- **iPhone keeps Safari and the Home Screen app apart.** Opening the link in Safari shows an
  empty app; install it and use that.
- **The figures are illustrations.** They show the movement and pace, not perfect anatomy.
- **Strength scores are estimates.** See `arch-strength-score.md` for exactly what is measured
  and what is assumed.
