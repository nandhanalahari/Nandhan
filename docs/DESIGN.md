# Design system: terminal over a universe

The portfolio of Nandhan Alahari: CS @ UT Dallas, ML systems engineer, ACL 2025 co-author, multi-time hackathon winner.
Audience: recruiters and engineers deciding in ~30 seconds whether to talk to him. Primary job: make the work
undeniable (real numbers, real artifacts) and let the site itself show craft.

## Concept
Two layers. Behind everything, one persistent WebGL universe (`src/cosmos/`): the hyperspace intro, the galaxy hero,
and a scroll journey that flies the camera to one world per project. In front, a quiet terminal UI: lowercase mono
chrome, flat dark-navy panels, very few words. The universe is the one loud thing; the foreground stays out of its way.

**Restraint is the rule.** Each section is: kicker, heading, at most one short line, then the essential content.
If a label, number or link already appears nearby, cut the second copy.

## Tokens (`src/styles/tokens.css`, never raw hex in components)
| Token | Value | Role |
|---|---|---|
| `--void` | `#06060e` | page background |
| `--panel` / `--glass` | `#0c0e26` | every panel and card: solid fill, never translucent |
| `--panel-head` | `#12153a` | console title bar, active list row |
| `--line` / `--line-strong` | violet-blue at 16% / 32% | 1px borders and rules |
| `--star` | `#edeff7` | primary text |
| `--dust` | `#9aa0c4` | secondary text |
| `--dim` | `#7880b2` | tertiary mono text (≥ 4.5:1 on void, panel and panel-head) |
| `--violet` | `#a579f5` | the accent: kickers, primary buttons, current nav pill, focus of attention |
| `--ion` | `#4a9eff` | links in cards, the header email button, focus ring |
| `--flare` | `#ffb067` | awards only (the `.chip`) |
| `--heat` | `#ff5e5e` | errors and overheat (DC Router replay) only |

Radius: `--r-sm 6px` (tags, chips), `--r-md 10px` (panels, consoles, cards), `999px` (buttons, nav pill).
No drop shadows, no glows, no `backdrop-filter` (disabled globally for performance).

## Type
- **Space Grotesk** 600: headings (`h1`–`h4`), world names, metric values.
- **Inter**: body and taglines, 16px/1.6.
- **JetBrains Mono**: all chrome: kickers, nav, buttons, tags, chips, console titles, labels, footer, status bar.
  Chrome is lowercase.
- Section heading size `--t-2xl`; world and case-study names go up to ~4–5rem. Nothing larger except the hero name.

## Primitives (`src/styles/terminal.css`, `src/components/term/Term.tsx`)
- `<Kicker index="01">venue</Kicker>` (inner pages): `• 01 — venue`, violet mono, wraps on narrow screens. Case-study sections use
  `h2.kicker` so the label is the heading.
- `<Console title="…">`: flat panel with a three-dot title bar (`console — title`). Use it for lists and data:
  current roles, approach steps, results, evaluation rows, contact.
- `<Row label="…">` / `.crow`: one `key  value` line inside a console.
- `.card`: flat panel without a title bar (principles, credentials, pager).
- `.btn` (outline pill) and `.btn--primary` (violet pill): the only button styles. At most one primary per section.
- `.tag`: stack items. `.chip`: the one award per project, flare outline, never repeats the venue (`Project.honor`).

## Layout
- Container `min(1360px, 100% - 2*var(--gutter))`, gutter `clamp(16px, 4vw, 40px)`.
- Home stops keep the journey layout: the world on one side, text in the opposite 48% (>= 900px); below 900px the world
  sits in the top 46svh and the text is one flat panel underneath.
- Header: wordmark, lowercase mono nav with a violet pill for the current page, ⌘K, email. On `/` the header is
  always transparent (no fill, border or blur); elsewhere it fills on scroll. Footer: one mono line (©, links,
  Dallas time). No status bar.
- The home page keeps its own editorial treatment (no kickers or consoles): each world is award line, name, one
  line, three plain numbers, one "Read the case study" link. Terminal chrome lives on the inner pages.
- No horizontal scroll at 360px and 390px on any route.

## Motion
- The cosmos and the intro are the motion. Foreground: the hero name rises once, the typed line types, hover states.
- Easing `--ease-out`; durations 160ms (hover), 320ms (state). Only `transform`/`opacity`/colors. Never `transition: all`.
- `prefers-reduced-motion`: tokens collapse durations; every keyframe animation sits behind `no-preference`.

## Quality floor
- Semantic HTML; one `h1` per page. Visible `:focus-visible` ring (`--focus`). Skip link.
- Touch targets ≥ 44px on mobile. Text contrast ≥ 4.5:1. Decorative canvas and dots `aria-hidden`.
- Copy: short, active, specific. Curly quotes, `…`, `&nbsp;` between number and unit.
