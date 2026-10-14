---
name: document-change
description: How to document a new feature or capability in Amadora. Use whenever a change adds a capability, a table, an integration, an environment variable, or alters a documented flow — before committing that change. This is Amadora's tailored copy.
---

## Document the change

Documentation lands in `docs/` **in the same change as the code**, never as a follow-up.
A feature that ships undocumented is a feature the next person has to reverse-engineer.

### When this applies

Write or update a doc when a change:

- adds a **capability** a user or operator can see
- adds or alters a **database table, column or enum**
- adds an **external integration** (a provider, an API, a CLI)
- adds or changes an **environment variable**
- changes a **flow already described** in an existing doc
- introduces an **invariant** others must not break

Skip it for refactors with no behavioural change, copy tweaks and dependency bumps.

### Decide: new file or existing one?

**Update an existing doc** when the change extends something already documented.

**Add `docs/arch-<topic>.md`** when the change introduces a subsystem with its own data
model and rules — something a reader would look for by name. One topic per file.

Amadora's docs today: `arch-overview` · `arch-data` (on-phone store, snapshots) · `arch-backup`
(sign-in, backup, reminders) · `arch-training-engine` (plans, progression) ·
`arch-strength-score` (score method and sources) · `arch-figures` (the animated figures) ·
`design-system`. A change to how hard training is, or how scores are computed, always updates
`arch-training-engine.md` or `arch-strength-score.md` — those numbers are the product.

Either way, also update:

- `docs/arch-overview.md` — the stack table, directory map, and env table
- `README.md` — if setup, commands or environment changed
- `docs/design-system.md` — if the change adds a token, a primitive or a layout rule
- `AGENTS.md` — only if the change adds an invariant that must not be broken

If the project has none of these yet, create `docs/arch-overview.md` and `AGENTS.md` the
first time this skill applies.

### Structure of an architecture doc

```markdown
# <Project> — <Topic>

One or two sentences: what this is and why it exists.

> Related: [other-doc.md](./other-doc.md) (what that one covers)

---

## 1. The shape
The data model or flow, as a diagram. Lead with the picture.

## 2. Where the data lives
A table mapping each concern to the file that owns it.

## 3-N. How it behaves
The rules, the edge cases, and the decisions that are not obvious from the code.

## Last section: how to extend it
The concrete steps to add the next one of these.
```

### What to actually write

- **Explain why, not what.** The code says what it does; the doc says why it is that way.
- **Diagram the shape first.** An ASCII tree or flow beats three paragraphs.
- **Use a table for every mapping** — concern to file, status to label, variable to purpose.
- **Name real files and functions**, so a reader can jump straight there.
- **Record the failure that motivated a rule.**
- **State the limits honestly.** If something is simulated or best-effort, say so.
- **Write plain English**, present tense, no marketing.

### What not to write

- No changelogs or dated entries — git history is the changelog.
- No pasted code blocks that will drift. Reference the file instead.
- No "TODO" or "coming soon" sections.
- No restating the diff.
- No real user data, ever. Documentation examples are invented.

### Before you commit

- [ ] Every new capability has a doc, or a section in an existing one
- [ ] `docs/arch-overview.md` stack table, directory map and env table are current
- [ ] New environment variables are in `.env.example` **and** the overview
- [ ] New commands are in `README.md` and the overview's command list
- [ ] Cross-links between related docs go both ways
- [ ] Any new invariant is in `AGENTS.md`

When Sharan asks for the commit, commit the docs with the code in it, following `commit-changes`.
