---
name: preview-change
description: REQUIRED once a feature or bug fix is implemented in any project under 04_Projects — restart the dev server on port 3000 (asking before killing whatever holds it), screenshot the change, and wait for Sharan's go-ahead. Trigger this whenever you finish implementing a feature, a fix or a UI change and are about to say it is ready; whenever you are about to run `npm run dev`, start a dev server, or kill a process on a port; and whenever Sharan asks to see, preview or screenshot a change. If the project has its own .claude/skills/preview-change, that copy wins.
---

## Preview the change

Sharan often reviews from Remote Control, away from the machine. A change is not "ready"
until it is running on `http://localhost:3000` and Sharan can see it in screenshots in the
conversation, without testing it locally.

The order is fixed:

1. **Finish and check.** Implement, then run the project's own checks (typecheck, lint, tests).
2. **Find what holds port 3000.** If it is free, go to step 4.
3. **Ask before killing it.** Name the PID and the process, then stop and wait for Sharan's
   answer. Never kill on your own.
4. **Kill that PID only, then start the dev server** with `npm run dev`, on port 3000.
5. **Screenshot the change** and show the screenshots in the conversation.
6. **Wait for the go-ahead.** Say it is ready and leave it uncommitted.
7. **Commit when asked. Push later, only when asked** — two separate steps (`commit-changes`).

### Port 3000, always

- The dev server runs on **port 3000 only**, unless Sharan names a different port. Never
  let it move to 3001 or above because 3000 was busy, and never start a second server next
  to the first.
- Find the holder (PowerShell):
  ```powershell
  Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)" } |
    Select-Object ProcessId, Name, CommandLine
  ```
  (Git Bash: `netstat -ano | grep LISTENING | grep ':3000 '`, then `tasklist //FI "PID eq <pid>"`.)
- **Tell Sharan once, then wait.** One short message: the PID, the process name, and which
  project it belongs to (read it from the command line, e.g. `…\Squad\node_modules\next\…`).
  For example: *"Port 3000 is held by PID 18244, `node.exe` running `next dev` from `Squad`.
  OK to kill it and start this project's dev server?"* Then end the turn. Ask again each time,
  even for a server you started yourself earlier in the session.
- **Only after Sharan says yes**, kill exactly that PID, and confirm the port is free:
  ```powershell
  taskkill /PID <pid> /F
  ```
  Nothing broader: no killing every `node.exe`, no `npx kill-port`, no other PID.
- **Start the server** from the project root, in the background so it keeps running:
  `npm run dev`. Next.js uses 3000 by default. A Vite project needs the port named:
  `npm run dev -- --port 3000 --strictPort`. Wait for the "ready" line, then check that it
  really is on 3000 before taking any screenshot.
- Leave the server running at the end. It is how Sharan opens the change.

### Screenshots

- **Capture what changed**, on the page where it shows: the new screen, the fixed state, the
  error that no longer appears. For UI work, take a phone shot (390×844) and a desktop shot
  (1280×800). For an interaction, capture before and after.
- **How:** use the session's browser tools if it has them (built-in browser pane or Claude in
  Chrome; load their skill first). Otherwise use Playwright, the project's own copy when it
  has one:
  ```bash
  npx playwright screenshot --viewport-size=390,844 --full-page http://localhost:3000/<path> <scratchpad>/screenshots/<name>-phone.png
  ```
- **Save them in the session scratchpad** under `screenshots/`, never in the repo, with names
  that say what they show (`checkin-form-phone.png`, not `shot1.png`).
- **Show them.** Open each PNG with the Read tool so it renders inline in the conversation,
  which is what Sharan sees on Remote Control. Then list the file paths with one line each
  saying what the shot proves.
- **Pages behind sign-in:** follow the project's verify skill or test login. If you cannot get
  past login, say so. Never present a login screen or an unrelated page as proof.
- **Nothing visual?** For a backend-only fix, say there is nothing to screenshot and show the
  evidence instead: the request and its response, or the test output.
- **Be honest about what the shots show.** If a screenshot shows the change not working, say
  so and fix it before calling it ready.

### Mark what changed

- **Point at the change in every preview shot.** Before the screenshot, draw a numbered ring
  around each new or changed element, with a short label ("1 New: Created reports"). Use a
  colour the app itself does not use. A viewer must see what changed without reading the
  message.
- **Two or three shots per feature is enough**: the main state, plus the one that proves the
  tricky case (phone, empty, error). Mark only what this change did, not the whole page.
- **How:** with Playwright, inject absolutely positioned outline and label elements over the
  target's bounding box, then take the shot. Use the project's helper when it has one
  (Nebula: `scripts/preview/annotate.mjs`).

### Direct links

- **End every preview with the localhost links to each changed page**, one per line, grouped
  by feature: `http://localhost:3000/<path>`, with real ids and tokens filled in, so Sharan opens
  the exact page in one click. Include the query string that opens the right tab or state.
- No text around the list beyond a feature name per group. If the dev server is not running,
  say so in one line above the links.

### Go-ahead, commit, push

- After the screenshots, say the change is ready and stop. Sharan reviews and gives the
  go-ahead or asks for changes.
- **Commit only when Sharan asks for it**, following `commit-changes`.
- **Push only when Sharan later asks for that push.** Commit and push are separate steps:
  never chain a push onto a commit, and never push work Sharan has not approved.
