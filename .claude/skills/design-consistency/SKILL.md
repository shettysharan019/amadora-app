---
name: design-consistency
description: Visual and interaction rules for Amadora (the brand system: blue #0066FF, black, Inter, the Amadora logo). Use whenever adding or changing a page, component or style — before writing markup, and again before committing UI work. This is Amadora's tailored copy.
---

## Design consistency

Amadora follows its brand system: Primary blue `#0066FF`, On Dark `#0B0B0F`, white cards on
`#F6F7FA`, Light Blue tints, Inter, pill buttons and fields, round icon badges, a floating white
tab bar, and the Amadora logo (`src/components/brand/logo.tsx`) wherever the brand should show.
`docs/design-system.md` holds the tokens, type, components and chart rules. **Read it before
writing markup.** When in doubt, match the brand board.

### Non-negotiables

1. **Tokens, never hex.** Colours are defined once as CSS variables / Tailwind theme tokens
   (`bg-brand`, `text-ink`, `border-line`) and used by name. A hex in a component is a bug.
2. **Filled controls must pass contrast.** White text on an accent needs ≥ 4.5:1. If the
   accent does not reach it, the project names a deeper variant for filled controls.
3. **Muted greys are not body text.** Any colour below 4.5:1 on the canvas is for
   decoration and disabled states only.
4. **Copy lives in one place.** Product strings come from a content module, data from the
   database. A literal in a component is a string nobody will find when the copy changes.
5. **Never invent data to fill a slot.** A section with nothing true to show renders an
   honest empty state or nothing at all.
6. **Colour is never the only signal.** Every selected, active or status state carries a
   tick, a dot, a rule or a word as well.
7. **The page's name lives in `NavBar`.** It sits in the fixed top bar, left-aligned beside the
   back button, and stays there while the content scrolls. Never repeat the title as a heading in
   the content, never stack two bars. Home's bar carries the logo (`brand`) instead, with the
   greeting as its heading. Every tab's bar ends in `ProfileButton`. Screens that open on a hero —
   the welcome intro, the workout player and exercise detail (title in the hero) — go without one.
10. **Dark is a scope, not a guess.** The welcome screen and black elevated cards use
    `.theme-dark` (`Card tone="hero"`); a sheet on a dark screen passes `dark`. Never hard-code a dark colour.
11. **The logo is never redrawn or recoloured by hand.** Use `Logo` / `LogoMark` (brand or mono)
    and `npm run icons`; the traced paths live in `src/lib/brand/logo-paths.ts`.
12. **Blue text uses `accent-ink`, not `primary`.** `#0066FF` text is under 4.5:1 on the light-blue
    tint; fills and buttons use `primary`, words use `accent-ink`.
13. **A type utility never shares a name with a colour token** (`text-hero` vs `--color-hero`
    once rendered a headline black on black).
8. **Use the iOS type utilities** (`text-headline`, `text-subhead`…) — never ad-hoc font sizes —
   and only through `cn()`, which knows they're sizes, not colours.
9. **Charts follow the dataviz rules in `docs/design-system.md` §4**: validated series colours,
   legend + end labels for ≥ 2 series, tooltips, an `sr-only` table, text never in series colour.

### The traps

- **`peer-checked:` only reaches siblings.** An indicator nested inside the `<label>` needs
  `group` on the label and `group-has-checked:`.
- **The body is `overflow-x: clip`, never `hidden`** — `hidden` breaks every `sticky`. But don't
  rely on it: browsers that ignore `clip` zoom the whole page out when anything is too wide.
- **Never pick layout with newer selectors like `:has()`.** Which bar, panel or header shows is
  decided in markup (from the route or props) on the server. A `body:has(...)` rule that hid one
  of two top bars was ignored by older phone browsers, which then showed both.
- **A sticky element only sticks inside its parent.** Make the sticky bar a direct child of the
  page, not of a wrapper that is only as tall as the bar.
- **Reading the clock inside a component** (`Date.now()` in render) trips
  `react-hooks/purity`. Read it once per request and pass it down.
- **`setState` in an effect to react to a route change** — do it from the `onClick`.
- **Time zones.** Every date is formatted through one `src/lib/dates.ts` with an explicit
  `timeZone`. Never a bare `toLocaleString`.

### Reach for what exists

Before writing a new component, check `src/components/ui/*` and `src/components/brand/*`
(NavBar, TabBar, Logo/LogoMark, Section/Row/SeeAll, Card tones, Tag, Status, IconTile, Button
variants, TextField, Toggle, Segmented, Stepper, Choice, Pill, Sheet, Rings, Blobs). One icon set
(lucide), ~2px rounded strokes, as on the brand board. Do not add a new shell/layout
when an existing one fits.

### Responsive

Design at 360px first. No horizontal scroll at 360px and 390px. Scale type with `clamp()`
or an `sm:` step. A card rail (horizontally scrolling) shows the next card clipped so it
reads as scrollable.

### Before committing UI work

- [ ] Renders at 360px and 390px with **no horizontal scroll**, checked with
      `body { overflow-x: visible }` injected so nothing is merely being clipped
- [ ] On phones the page's name is in the top bar (one bar only), with no title or subtitle
      repeated at the top of the content
- [ ] Every colour is a token; no sentence is set in a muted grey
- [ ] Selected and status states carry shape or a word, not only colour
- [ ] Icon-only controls have `aria-label`; toggles have `aria-pressed`
- [ ] Active navigation has `aria-current` **and** a visual treatment beyond colour
- [ ] Empty, loading and error states exist, and errors say what to do next
- [ ] Any new date or time is formatted through `src/lib/dates.ts` (phone-calendar day keys)
- [ ] Checked in dark mode as well as light
- [ ] Any new animation opts out under `prefers-reduced-motion`
- [ ] Changing numbers use `tabular-nums`
- [ ] Lint and typecheck pass

### Voice

Plain, warm, direct, never pushy. Say what happened, then what to do. "You're offline. It'll
back up when you reconnect" beats "Sync failed". Copy goes in `src/lib/copy.ts`.

### When a change needs a new rule

If you introduce a pattern others should follow, add it to `docs/design-system.md` in the
same change, and use `document-change` for the rest of the documentation.
