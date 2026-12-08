# Amadora — Sign-in, backup and reminders

The phone holds the data; the server keeps a sealed daily copy so a lost phone isn't lost
history, and sends each person's reminder at their own time. Both are optional and off until the
person signs in with Google.

> Related: [arch-overview.md](./arch-overview.md) · [arch-data.md](./arch-data.md) (the snapshot format)

---

## 1. The shape

```
after a workout, or on open if >20 h since the last
  (also right after a hand-logged, edited or deleted workout)
  phone: snapshot JSON ─gzip─▶ PUT /api/backup ─seal (AES-256-GCM)─▶ backups
                                                  slot 1 ← slot 0, slot 0 ← new   (one batch)
                                                  users.last_trained_on ← x-last-trained
                                                  owner only: sessions ← the snapshot's workouts (arch-health.md)

new phone: sign in ─▶ GET /api/backup (exists? when? how many?) ─▶ "Restore my history"
           GET /api/backup/download ─unseal─▶ gunzip ─▶ replace local data

Settings ▸ Remind me ─▶ push subscription ─▶ POST /api/push
                     ─▶ PUT /api/reminder ─▶ cron-job.org job: HH:MM, time zone, training weekdays
cron-job.org at that minute ─▶ POST /api/cron/remind?u=… (Bearer CRON_SECRET)
                             ─▶ trained today (their calendar)? skip : push
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Tables | `src/lib/server/schema.ts`, migrations in `src/lib/server/migrations/` |
| Sealing | `src/lib/server/crypto.ts` |
| Backup upload / info / download | `src/app/api/backup/route.ts`, `src/app/api/backup/download/route.ts` |
| Push subscribe / test / send | `src/app/api/push/`, `src/lib/server/push.ts` |
| Reminder setting and the cron-job.org job | `src/app/api/reminder/route.ts`, `src/lib/server/cronjob.ts` |
| The reminder firing | `src/app/api/cron/remind/route.ts` |
| Delete everything | `src/app/api/account/route.ts` |
| Phone side of all of it | `src/lib/sync/client.ts` |

## 3. How it behaves

- **Two backups per person, overwritten.** Storage grows with history (~100 KB per year
  gzipped), not with the number of uploads. Slot 1 means a bad upload can't wipe a good copy.
- **Sealed with a key the database never sees.** `BACKUP_KEY` lives in Vercel's environment.
  A leaked `DATABASE_URL` exposes only noise. The operator could still decrypt with the key —
  this protects against leaks, not against the person running the server.
- **Cost stays at zero.** About one backup call per person per day, and reminders wake Neon only
  at each person's minute. A per-minute "who's due?" check would keep Neon awake all month and
  use up its free compute; that's why reminders are cron-job.org jobs, not a polling cron.
- **The reminder knows only the date you last trained** (sent with the backup), so it stays quiet
  after you've worked out. Rest days are skipped by the job's weekdays. Changing the schedule in
  Settings re-saves the job's days.
- **cron-job.org's free API allows 100 calls a day** and 5 job creations a minute — plenty for a
  handful of people. A failed call shows "Couldn't schedule the reminder. Try again in a minute."
- **Signing out keeps the phone's data.** Backups then return 401 and Settings offers sign-in again.
- **Deleting the account** removes the cron job, then the user row; backups, endpoints and the
  reminder cascade.

## 4. Apple Health (not built)

A web app can't read HealthKit. The options, for when it's wanted:

| Option | Trade-off |
| --- | --- |
| iOS Shortcut copies recent heart rate / sleep; "Sync Health" pastes it | Local, ~5 s a day; one-time Shortcut setup |
| Import Health's "Export All Health Data" zip | Local but huge and manual |
| Native wrapper (Capacitor + HealthKit) | Real access; needs a Mac and a paid Apple developer account |

The readiness check-in (sleep, soreness) is the stand-in today.

## 5. Extending it

New server-side state must not hold workout data, except the owner's `sessions` mirror (AGENTS.md #1,
[arch-health.md](./arch-health.md)). Add a table to `schema.ts`,
`npm run db:generate`, `npm run db:migrate`, and an `ON DELETE CASCADE` reference to `users` so
account deletion still removes everything.
