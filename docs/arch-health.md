# Amadora — Watch data and workouts on the server

The owner's Amadora workouts and their Huawei watch data sit in one Neon database. Claude can
then answer questions like "how did this morning's session go?" with the heart rate the watch
recorded during it, last night's sleep and longer trends. The phone stays the source of truth for
workouts. Only the owner's workouts are mirrored, and only after they have happened.

> Related: [arch-backup.md](./arch-backup.md) (the backup call the mirror rides on) ·
> [arch-data.md](./arch-data.md) (the snapshot format) · [arch-overview.md](./arch-overview.md) ·
> `../health-pipeline/README.md` (ingest, the MCP server, its roles and deploy)

---

## 1. The shape

```
Huawei watch → Huawei Health → Health Sync → Health Connect → HC Webhook (phone)
   07:00 daily (Scheduled mode), or "Sync now" ─▶ POST /ingest/hc-webhook (health-pipeline, AWS Lambda)
                                                        └▶ Neon: health.* (samples, sleep, watch workouts)

Amadora (phone) ─ finish / edit / delete a workout ─▶ PUT /api/backup (gzipped snapshot)
                                                        ├▶ backups (sealed, as before)
                                                        └▶ sessions (owner only, readable, one row per workout)

Claude ─▶ POST /mcp (health-pipeline, OAuth) ─▶ reads health.* + public.sessions (role health_mcp)
Today ▸ watch card ─▶ GET /api/health/summary (owner only) ─▶ one query over health.* + sessions

"Sync now" on the phone:
  1. POST http://127.0.0.1:<port>/sync?days=2  (HC Webhook's local server, Bearer token)
     HC Webhook reads Health Connect and posts to the ingest URL, then answers.
  2. GET /api/health/summary  → the card shows the latest.
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| `sessions` table | `src/lib/server/schema.ts`, migration `src/lib/server/migrations/0001_owner_sessions.sql` |
| Owner check, snapshot unpacking, session rows, the mirror's SQL | `src/lib/server/mirror.ts` |
| Mirror runs inside the backup's batch | `src/app/api/backup/route.ts` |
| Backup after a hand-logged, edited or deleted workout | `src/app/log/page.tsx`, `src/app/session/page.tsx` |
| The card's one query | `src/lib/server/health.ts` |
| The card's route (owner only) | `src/app/api/health/summary/route.ts` |
| Summary shape, row mapping, once-a-day rule | `src/lib/health/summary.ts` |
| HC Webhook trigger, local settings, the cached card | `src/lib/health/client.ts` |
| The card on Today | `src/components/app/health-card.tsx` |
| Settings ▸ Watch sync | `src/components/app/watch-sync-settings.tsx` |
| Copy | `HEALTH` in `src/lib/copy.ts` |
| `health.*`, `mcp_auth.*`, ingest, MCP tools, roles | `../health-pipeline` |

## 3. How it behaves

- **Owner only.** `HEALTH_OWNER_EMAIL` names the one Google account whose workouts are mirrored and
  who sees the watch card. For any other account, the backup works as before and the card route
  answers 403. With the variable empty, nobody's workouts reach the server readably.
- **The mirror rides on the backup.** The phone already sends its whole snapshot, gzipped, right
  after each workout. The server unpacks it, checks it with the snapshot's zod schema and, in
  the same `db.batch`, upserts every session and deletes the owner's rows that are no longer in
  it. That is one call and one Neon wake per workout, with no new client code to fail. An edit or
  a delete triggers a backup too, so the mirror follows.
- **An empty snapshot never wipes the mirror.** A new phone backs up before it restores, so a
  snapshot with no sessions skips the mirror. A snapshot that fails to unpack still stores as a
  backup, and the mirror skips it.
- **A gzip bomb is refused.** Unpacking stops at 64 MB (the upload itself is capped at 4 MB).
- **Facts only.** A `sessions` row is the `SessionLog`: times, kind, readiness, `entries` as
  jsonb. Heart rate, zones and drift are worked out when they are read, from
  `health.instant_sample` in the session's window. The watch workout that overlaps most is
  matched at read time, too. `health.workout_link` stays for manual overrides only.
- **Hand-logged sessions have no window.** They start and end at noon on their day, so they get
  no heart rate. Claude is told so (`heartRateNote`).
- **One scheduled sync a day.** HC Webhook in Scheduled mode at 07:00, so last night's sleep is
  included. The card asks the server once a day after 07:15 (`summaryDue`), otherwise it shows
  the copy saved on the phone. No server cron.
- **What "Sync now" can and can't do.** It reaches HC Webhook only on the phone that runs it
  (127.0.0.1), and only when its local HTTP server is on. It starts the sync from Health Connect
  onwards. It can't make Huawei Health or Health Sync pull from the watch, so data that hasn't
  reached Health Connect yet won't come. On a laptop, or when HC Webhook doesn't answer, it reads
  the latest from the server and says so.
- **The HC Webhook token stays on the phone.** It lives in localStorage
  (`amadora.watchSync`), not in `Data`, so it never travels in a backup or reaches the server.
  HC Webhook's local server listens on every interface, so its auth must be on: without it,
  anyone on the same Wi-Fi could trigger syncs.
- **Chrome may ask once** to let Amadora reach devices on the local network the first time Sync
  now calls 127.0.0.1. Allow it, or Sync now falls back to reading the server.
- **Heart rate needs the watch on and measuring.** Turn on continuous heart-rate monitoring in
  Huawei Health. Otherwise the watch may sample only every few minutes outside a watch workout.
- **What Claude sees** (health-pipeline MCP, read-only): `get_amadora_sessions` (sets, totals,
  readiness, the session's heart rate and the overlapping watch workout) and
  `analyze_amadora_session` (full zones, drift, 60-second recovery). `get_daily_briefing`
  includes yesterday's and today's sessions. `health_mcp` can read `public.sessions` and nothing
  else of Amadora's, not even `users`.

## 4. Setup order

1. Amadora: `npm run db:migrate` creates `sessions`.
2. health-pipeline: `OWNER_DATABASE_URL=… npm run migrate` (`health`, `mcp_auth`).
3. health-pipeline: `OWNER_DATABASE_URL=… npm run roles`, run in your own terminal, because it prints
   the two role URLs. It must run after step 1 so `health_mcp` gets `SELECT` on `sessions`.
   Running it again re-keys both passwords.
4. Set `HEALTH_OWNER_EMAIL` in Vercel and redeploy Amadora.
5. Deploy health-pipeline and set up the phone (see its README).
6. Phone: HC Webhook ▸ Scheduled mode, one time, 07:00. Turn on its local HTTP server and auth.
   Then paste the token into Amadora ▸ Settings ▸ Watch sync.

## 5. Extending it

- **A new field on `SessionLog`:** add it to `sessionRows` and the `sessions` table
  (`db:generate`, `db:migrate`), to health-pipeline's `test/fixtures/amadora-tables.sql` and its
  `selectSessions` query, then to the MCP tool's description.
- **Another person's watch data:** not built. It needs a user id on every `health.*` row and on
  the ingest token, `HEALTH_OWNER_EMAIL` turned into a per-user opt-in, and MCP tokens scoped to
  one user.
