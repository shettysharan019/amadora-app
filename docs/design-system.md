# Amadora — Design system

The Amadora brand system: a confident blue (`#0066FF`) for energy and action, black (`#0B0B0F`)
for weight and contrast, white cards on a cool `#F6F7FA` background, light-blue tints, Inter
throughout, pill buttons and fields, round icon badges, and the Amadora mark wherever the brand
should show. Light-first; dark follows the phone.

> Visual source of truth: the brand board (logo variations, colour system, typography,
> components) and the logo file, both kept by Sharan. Working checklist:
> `.claude/skills/design-consistency/SKILL.md`.

---

## 1. The logo

`src/lib/brand/logo-paths.ts` holds the mark traced from the brand logo into two vector layers:
the swooshes (`LOGO_INK`) and the wave + dot (`LOGO_BLUE`). Never redraw it.

| Use | How |
| --- | --- |
| Home top bar | `<NavBar brand={<Logo size={26} />} />` — mark + "amadora" in a row, fixed while scrolling |
| Welcome screen | `<Logo layout="stacked" />` on black, like the board's lead tile |
| Loading splash | `<Splash />` — the mark alone, centred |
| Settings footer | `<Logo size={22} />` |
| App icon, favicon, Apple touch icon | Black tile, white swooshes, blue wave and dot (`npm run icons`) |
| Android notification badge | White silhouette |

`LogoMark tone="brand"` follows the theme (black swooshes on light, white on dark — the
`logo-ink` token); `tone="mono"` is all white for a blue background. The wordmark is set in
Outfit to match the logo's geometric letters; everything else is Inter.

## 2. Tokens

Defined once in `src/app/globals.css`; components use the Tailwind names, never a hex.

| Token | Light | Dark | Brand name / use |
| --- | --- | --- | --- |
| `primary` | `#0066FF` | `#0066FF` | Primary — energy, action; buttons, selected chips, toggles (white on it 4.8:1) |
| `primary-hover` | `#0047D6` | same | Dark Blue — hover, active, pressed |
| `accent-soft` | `#E8F1FF` | `#0F2547` | Light Blue — subtle backgrounds, tinted buttons, icon badges |
| `accent-ink` | `#0058DB` | `#5C9DFF` | Blue **text** (links, "See all", tinted labels): 5.4:1 on light blue |
| `accent` / `on-accent` | `#0066FF` / white | same | Rings, ticks, marks |
| `hero` | `#0B0B0F` | `#16161B` | On Dark — the black elevated card |
| `canvas` | `#F6F7FA` | `#0B0B0F` | Background |
| `surface` | `#FFFFFF` | `#16161B` | Surface — cards, sheets, fields |
| `raised` / `fill` / `fill-2` | `#F6F7FA` / `#EEF0F3` / `#E2E5EA` | darker greys | Rows on cards, grey chips and buttons, tracks |
| `label` | `#1A1A1A` | `#F5F6F8` | Text Primary — headings and body |
| `label-2` | `#676C76` | `#A3A7B0` | Text Secondary. The board's `#717680` is 4.26:1 on the background, so this is a touch darker to pass 4.5:1 everywhere |
| `label-3` | `#A4A8B0` | `#5C5F68` | Decoration only — **never text** |
| `success` / `-ink` / `-soft` | `#12B76A` / `#067647` / `#E7F8EE` | | Active, done, saved |
| `danger` / `-ink` / `-soft` | `#D92D20` / `#C01C28` / `#FDECEC` | | Cancelled, errors, "This hurts", destructive |
| `logo-ink` | `#0B0B0F` | `#FFFFFF` | The logo's swooshes; the black button |
| `seq-1..5` | blue ramp 150→650 | flipped | Body map (validated blue ramp) |
| `series-1..3` | validated blue/orange/aqua | dark steps | Reserved for multi-series charts |

Radii: cards 24px, list groups 20px, buttons, fields and chips fully round.

## 3. Type — Inter

| Brand style | Size / line | Weight | Utility |
| --- | --- | --- | --- |
| H1 | 40/48 | Bold | `text-display` (welcome headline, exercise name) |
| H2 | 32/40 | Bold | `text-large-title` (screen titles) |
| — | 28/36 | Bold | `text-title-1` |
| H3 | 24/32 | Semibold | `text-title-2` |
| H4 | 18/28 | Semibold | `text-title-3` (section and card titles) |
| Body | 16/24 | Regular | `text-body`, `text-headline` (semibold) |
| Caption | 14/20 | Regular | `text-subhead` |
| Small | 12/16 | Regular | `text-caption` |

Inter and Outfit are self-hosted via `@fontsource-variable` (offline). Utilities are registered
with tailwind-merge in `src/lib/cn.ts`. **A type utility must never share a name with a colour
token** — `text-hero` once rendered the welcome headline black on black because `--color-hero`
also made `text-hero` a colour.

## 4. Components

All in `src/components/ui/` and `src/components/brand/`.

| Component | Brand board pattern |
| --- | --- |
| `Button` | Primary: `filled` blue, `dark` black, `outline` blue outline, `tinted` light blue — with `arrow`. Secondary: `gray` (Cancel), `outline-dark` (Learn More), `contrast` (Continue). Hover/pressed `primary-hover`; disabled light blue. 52px pills. A label never wraps: when buttons share a row and won't fit at 360px, give them `flex-auto` in a `flex-wrap` row or move one to its own full-width row. |
| `TextField` | White pill, leading icon, blue border on focus. |
| `Stepper` | − value + for reps, seconds and kilograms. The value is also a field: tap it to type the number (numeric keypad), clamped to the range on entry. |
| `Tag` | Chips: blue (selected/category), light blue, grey. |
| `Status` | Soft label with a dot and a word: active (green), done (blue), upcoming (grey), problem (red). |
| `Toggle`, `Choice`, `Pill`, `Segmented` | Blue when on/selected, plus a dot, tick or raised segment — never colour alone. |
| `TabBar` | Floating white bar of icon + name tabs (Small, 12/16). The current tab's icon sits in a filled blue pill and its name turns bold, with `aria-current`. |
| `NavBar` | Fixed top bar holding the page's name (H3, `text-title-2`, left-aligned beside the back button) and its actions; a hairline appears once content scrolls under it. Back button is a white circle with a chevron. |
| `ProfileButton` | The person's initial in a blue circle, top right on every tab (each tab's `NavBar` `right`, Home included); opens Settings. Page actions go in the content, not beside it — e.g. History's "Log a workout" button heads the list. |
| `Card` | `tone`: `plain` (white), `hero` (black elevated, always dark tokens), `soft` (light blue), `banner` (blue information banner), `success`, `danger`. |
| `IconTile` | Round icon badge, light blue by default. |
| `Section`, `Row`, `SeeAll` | H4 section title with a blue "See all"; white rounded group. |
| `Sheet`, `ConfirmSheet` | White, 28px top radius. |
| `Rings` | Blue progress ring. |
| `Blobs` | A soft light-blue wave and a small blue dot behind figures — the logo's motifs, quietly. |

## 5. Figures, charts and the body map

- **Figures** are near-black on light (white on dark), outlined in the card colour, over the soft
  light-blue wave.
- **Charts** use the brand blue for single-series marks (4.8:1 on white, 4.1:1 on black). The
  strength trend is three single-series charts. Every chart keeps a tooltip, an `sr-only` table and
  text in text colours.
- **Body map** uses the validated five-step blue ramp, matching the score bands; no-data muscles
  stay grey and say so.

## 6. Layout

- Light-first. The welcome screen is the one always-dark screen (the board's black logo tile);
  black elevated cards (`tone="hero"`) carry today's plan, the strength score, the body map and the
  weekly charts.
- Design at 360px first; no horizontal scroll at 360 or 390. Short text — buttons, pills, labels, titles — stays on one line at 360px; only sentences wrap.
- A card rail that bleeds to the screen edge (`-mx-4 px-4`) also takes `scroll-px-4`, so a snapped card lines up with the page edge instead of the screen edge.
- Home's top bar carries the logo (`NavBar brand`) instead of a name; the greeting below is its heading.
- Animations opt out under `prefers-reduced-motion`.

## 7. Voice

Plain, warm, upbeat, never pushy: "Small steps. Big changes." "5-day streak! Keep it going, nice work." Copy lives in `src/lib/copy.ts`.
