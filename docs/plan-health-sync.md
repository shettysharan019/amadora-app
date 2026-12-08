# Plan — Amadora workouts and watch data in one database

Goal: your Amadora workouts and your Huawei watch data land in Amadora's Neon database. Claude
reads both through the health-pipeline MCP server: heart rate during each workout, sleep and trends.

Design doc: https://claude.ai/artifact/L8LitVKq3Ynv2JAcdrvByv · Code: `../health-pipeline`.

## Decisions (Sharan, 2026-12-08)

1. Amadora is **owner-only**: only Sharan uses it. Other accounts were deleted from Neon on
   2026-12-08 (5 users, 0 sessions, no cron jobs). Server-side workouts are stored only for the
   account named by `HEALTH_OWNER_EMAIL`; any other sign-in keeps phone-only storage.
   Later, other people may connect their own health apps — not in scope now.
2. Workouts move to the server: invariant 1 in `AGENTS.md` is reversed. Invariants 3, 7, 8, 9 stay.
3. Heart rate for a session is **derived** from `health.instant_sample` in the session's
   `started_at`–`ended_at` window. A watch workout that overlaps is matched at query time.
   `health.workout_link` stays for manual overrides only.
4. One scheduled sync a day, 07:00 IST: HC Webhook's own Scheduled mode, on the phone. No server cron.
5. "Sync now" on Today: triggers HC Webhook's local `POST http://127.0.0.1:8787/sync`, then
   reads the latest from Neon and shows a health card (sleep, resting HR, last workout's HR).
6. AWS: Sharan's personal account, `ap-southeast-1` (Neon and Vercel are in Singapore).
8. Preview runs on port 3001 this time (Nebula keeps 3000).
7. Drizzle uses `generate` + `migrate` only, scoped to `public`; `health.*` and `mcp_auth.*`
   belong to health-pipeline's own migrator.

## Phases

| # | Builds | Depends on | Tested by |
| --- | --- | --- | --- |
| 1 | `sessions` table; the backup route mirrors the owner's sessions from the snapshot it already receives | — | unit tests for the mapping; route against a local Postgres |
| 2 | health-pipeline: `health_mcp` reads `public.sessions`; MCP tools `get_amadora_sessions`, `analyze_amadora_session`; briefing includes them | 1 | integration tests on Postgres 16 |
| 3 | `GET /api/health/summary` (owner-only), Sync now (HC Webhook local trigger), Settings ▸ Watch sync, Today health card | 1 | unit tests; port 3000 screenshots of each state |
| 4 | Docs: `AGENTS.md`, `arch-*`, new `arch-health.md`, health-pipeline README, design doc | 1–3 | read-through |
| 5 | Production: Amadora migration, `npm run migrate`, `npm run roles` (Sharan's terminal) | 1–2 | row counts, role grants |
| 6 | AWS deploy (CDK) and phone setup | 5 | HC Webhook log shows HTTP 200; `get_data_freshness` |

## Status

| Phase | Built | Tested | Applied where |
| --- | --- | --- | --- |
| 0 baseline | — | 43/43 health-pipeline tests | — |
| 1 | `sessions` table, mirror in the backup route, backup after edit/delete/log | 7 unit tests; mirror SQL on Postgres 16 (upsert, delete, empty guard, cascade) | `0001_owner_sessions` applied on Neon 2026-12-08 (0 rows) |
| 2 | MCP tools `get_amadora_sessions`, `analyze_amadora_session`, briefing; conditional grant | 46/46 health-pipeline tests | `health`, `mcp_auth` migrated on Neon 2026-12-08 |
| 3 | `/api/health/summary`, Sync now, Settings ▸ Watch sync, Today card | 42/42 Amadora tests; summary SQL on Postgres 16; `npm run verify`; screenshots on port 3001 (Sharan's choice), 360/390 px no overflow, dark mode | not deployed to Vercel |
| 4 | `AGENTS.md` #1, #7, #10; `arch-health.md`; overview, data, backup; health-pipeline README | read-through | — |
| 5 | Production: Amadora `db:migrate` (done), `npm run roles` (Sharan's terminal) | | roles pending |
| 6 | AWS deploy and phone setup | | waiting on the IAM yes |
