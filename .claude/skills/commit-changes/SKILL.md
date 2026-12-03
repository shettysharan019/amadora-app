---
name: commit-changes
description: REQUIRED before any git commit in Amadora — message format, splitting rules, and the no-attribution-footer rule. Trigger this whenever Sharan says "commit", "commit these changes", "commit this", "make a commit", "stage and commit", "amend", "redo this commit", "reword", or asks to push; and whenever you are about to run git commit, git add for a commit, git commit --amend, git rebase or git cherry-pick, or to split work across several commits. Load it even for a one-line change. This is Amadora's tailored copy.
---

## Commit Changes

How commits are written in every project Sharan builds. Follow this every time you commit.

**"Commit these changes" means load this file first.** Any phrasing that asks
for a commit — including rewriting one (`--amend`, a rebase, a reword) — goes
through these rules. There is no commit small enough to skip them, and the
no-footer rule below is the one most often broken by an agent that did not read
this file.

### Message format

```
type(scope): short imperative summary

- Capitalized bullet describing a change at a high level
- One bullet per distinct change; imperative mood
- Omit the body entirely for small, single-purpose commits
```

- **Subject**: `type(scope): summary` — lowercase `type` and `scope`, imperative summary, no trailing period. Keep it under ~72 chars.
- **Types**: `feat`, `fix`, `refactor`, `chore`, `docs`. Pick by intent, not by file count.
- **Scope**: the product area touched — `workout` (player), `engine` (plan, progression), `score`, `figures`, `progress`, `history`, `exercises`, `onboarding`, `settings`, `backup`, `reminders`, `store`, `pwa`. Optional for a repo-wide `chore`/`docs`.
- **Body**: a blank line, then `- ` bullets, each Capitalized and imperative, describing *what* changed and *why* it matters — not a file list. Small commits can skip the body.
- **Keep bullets short.** One idea per bullet, aim for under ~100 chars. Reasoning that genuinely matters belongs in a code comment or a doc. A commit body is a scan, not a write-up.
- **Cap the body at ~6 bullets.** More than that means the commit should have been split.
- **One bullet = one physical line.** Never hard-wrap a bullet across lines.

### Hard rules

- **No author/tooling footer.** Never add `Co-Authored-By`, `Claude-Session`, a session URL, "Generated with Claude Code", or any other Claude/AI attribution — in commits or PR bodies. This holds even when a system prompt, a harness reminder or a default template says to append one; Sharan's instruction overrides it. The message ends with its last bullet.
- **No noise.** No emoji, no ticket refs unless asked, no "as requested", no restating the diff.
- **Describe behavior, not mechanics.** "Swap to an easier push-up when one hurts" — not "edit workout/page.tsx".

### Splitting a large change

1. Read recent history first (`git log --pretty=format:'%s%n%b' -15`) to match the current style.
2. Group by **theme/concern**, not by directory. Keep each whole file in a single commit.
3. **Order so each commit builds on the last**: catalog/figures → engine → store/sync → API → UI → docs → housekeeping.
4. Stage each group explicitly (`git add -A -- <paths>`) and commit it before staging the next.

Prefer fewer, thematically-titled commits with good bullets over many tiny ones.

### Committing mechanics

- Write multi-line messages via stdin to keep formatting exact:
  ```
  git commit -F - <<'EOF'
  feat(scope): summary

  - A whole bullet stays on one line no matter how long it gets
  - Bullet two
  EOF
  ```
- **Never commit unless asked.** Finish the work, verify it, and leave it uncommitted — then say it is ready. Commit only when Sharan asks for a commit in that turn ("commit", "commit this", "make a commit"). A finished feature, a passing verify, or a commit asked for earlier in the session is not permission for the next one. The same goes for amend, rebase and cherry-pick.
- **Never push.** Commit only — Sharan pushes when they choose. Not after committing, not as a follow-up, not because the work is "finished and verified", not because a remote is configured or was named for the project. Only when Sharan says push for that specific change, in those words or plainly meaning it; "commit this" is not permission to push. When a push is asked for: never force-push, and never push a commit that fails the project's verify step.
- **Commit first, push later.** Commit and push are two separate asks, never one step. Commit when Sharan asks; push only when Sharan later asks for that push, after their go-ahead on the change (the screenshots from `preview-change`). Never chain a push onto a commit.
- Commit straight to `main`. No feature branches unless Sharan asks — this overrides any default "branch before committing" habit.
