# Amadora

Daily home workouts that grow with you. Every day there's a plan sized to the time you have,
an animated figure to follow for every move (it counts reps out loud, at the right tempo), and
a quick "how did that feel?" after each set that decides what tomorrow looks like. Strength
scores per muscle, a body map, charts and a forgiving streak show the progress.

It's a Progressive Web App: one Next.js codebase that installs on iPhone and Android from the
browser. Workouts live on the phone. Signing in with Google adds a daily encrypted backup and
reminders; nothing else leaves the phone.

| Welcome | Today | Follow the figure | Exercises | Exercise |
| --- | --- | --- | --- | --- |
| ![Welcome screen: stronger habits, happier you](docs/screenshots/welcome.webp) | ![Today's plan sized to 15, 25 or 45 minutes](docs/screenshots/today.webp) | ![An animated figure to follow for each move](docs/screenshots/workout.webp) | ![Exercise library by movement, with your current level marked](docs/screenshots/library.webp) | ![One exercise: reps, level, equipment and how to do it](docs/screenshots/exercise.webp) |

- Architecture: [`docs/arch-overview.md`](docs/arch-overview.md)
- Design system: [`docs/design-system.md`](docs/design-system.md)
- Invariants: [`AGENTS.md`](AGENTS.md)

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional — see below
npm run dev                  # http://localhost:3000
```

With an empty `.env.local` the whole training app works (it's all on the phone); sign-in,
backup and reminders stay off. `npm run verify` runs lint, typecheck, tests and a production build.

## Turning on backup and reminders (all free tiers)

### 1. Neon

Create a project, put its **pooled** connection string in `DATABASE_URL`, then `npm run db:migrate`.

### 2. Google sign-in

1. [Google Cloud Console](https://console.cloud.google.com/) → new project → **APIs & Services → OAuth consent screen**:
   External, app name "Amadora", default scopes (email, profile, openid). Add friends as test users, or **Publish app**.
2. **Credentials → Create OAuth client ID → Web application**. Authorised redirect URIs:
   `http://localhost:3000/api/auth/callback/google` and `https://<your-app>.vercel.app/api/auth/callback/google`.
3. Client ID and secret → `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`. `npx auth secret` → `AUTH_SECRET`.

### 3. Backup key

`openssl rand -base64 32` → `BACKUP_KEY`. **Keep a copy outside Vercel**: every backup is sealed
with it, and without it they can't be opened.

### 4. Push + reminders

1. `npx web-push generate-vapid-keys` → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`; `VAPID_SUBJECT=mailto:<you>`.
2. Sign up at [cron-job.org](https://cron-job.org) → **Settings → API** → create a key → `CRONJOB_API_KEY`.
3. `CRON_SECRET` = any long random string. `APP_URL` = the deployed URL, no trailing slash.

Each person's reminder becomes their own cron-job.org job at their time, in their time zone, on
their training days — so Neon only wakes when a reminder is actually due.

### 5. Deploy to Vercel

Import the repo, add every variable from `.env.example`, deploy. `vercel.json` pins functions to
Singapore (next to Neon's Singapore region).

## Installing on a phone

- **iPhone**: open in **Safari** → Share → **Add to Home Screen**, and always open it from there
  (Safari tabs keep separate storage). Reminders need iOS 16.4+ and the Home Screen app.
- **Android**: open in **Chrome** → ⋮ → **Install app**.

## Moving to a new phone

Signed in: install, sign in with the same Google account, tap **Restore my history**.
Not signed in: Settings → **Export to a file** on the old phone, **Import from a file** on the new one.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Local server |
| `npm run verify` | Lint + typecheck + tests + build |
| `npm run db:generate` | Migration from `src/lib/server/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run figures` | Render every exercise figure to `.figures/sheet-*.png` (`-- pushup squat` for some) |
| `npm run body` | Render the body map to `.figures/body.png` |
| `npm run icons` | Render the app icons from the logo |

## Brand

The look follows the Amadora brand system — blue `#0066FF`, black `#0B0B0F`, Inter — described in
[`docs/design-system.md`](docs/design-system.md). The logo is a traced vector in
`src/lib/brand/logo-paths.ts`; `npm run icons` renders the app icons from it. Inter (UI) and
Outfit (the wordmark) are self-hosted, so the app works offline.
