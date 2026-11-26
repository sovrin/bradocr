# 002 — Make the year-bar hover transition match what actually changes

- **Status**: DONE (2026-11-26)
- **Commit**: 6a7e936 (plus uncommitted working-tree changes from 2026-11-12; cite by code, not only by line)
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 1 file, ~5 lines

## Problem

On the overview, every year has twelve small bars (`.brag-timeline-bars`), each a link to its month.
Hovering one now changes its **colour** (the bar paints with `currentColor`), but the only transition
declared is on **opacity**, which no longer changes on hover. So the transition is dead code and the
colour change snaps.

```css
/* app/assets/app.css:494 — current, inside `.brag-timeline-bars { … }` (line 477) */
    & i {
        block-size: calc(var(--share, 0) * 100%);
        min-block-size: 2px;
        background: currentColor;
        opacity: 0.35;
        transition: opacity var(--ae-duration) var(--ae-ease);
    }
```

```css
/* app/assets/app.css:~511 — current, same block */
    & > a:hover {
        color: var(--ae-text);
    }
```

## Target

Transition `color` on the link itself. The bar (`i`, `background: currentColor`) and the month letter
both inherit the animated colour, so one transition covers both. Use the fast duration: this is
hover feedback, hit many times per visit.

```css
/* target */
    & i {
        block-size: calc(var(--share, 0) * 100%);
        min-block-size: 2px;
        background: currentColor;
        opacity: 0.35;
    }

    /* … `& > span { … }` block unchanged … */

    & > a {
        transition: color var(--ae-duration-fast) var(--ae-ease);
    }

    & > a:hover {
        color: var(--ae-text);
    }
```

`--ae-duration-fast` is aequitas' `0.22s / φ` ≈ 136ms; `--ae-ease` is `cubic-bezier(.2, 0, 0, 1)`.

## Repo conventions to follow

- Hover colour transitions in this file name the property and use aequitas tokens, e.g.
  `.brag-quote` (app/assets/app.css, `transition: color var(--ae-duration) var(--ae-ease);`).
- Never `transition: all`.

## Steps

1. In `app/assets/app.css`, inside `.brag-timeline-bars`, delete the line
   `transition: opacity var(--ae-duration) var(--ae-ease);` from the `& i { … }` block.
2. In the same block, directly above `& > a:hover { … }`, add
   `& > a { transition: color var(--ae-duration-fast) var(--ae-ease); }` formatted as in the target.

## Boundaries

- Do NOT change `[data-peak]` styling, bar sizes, or the empty-month `& > span` rules.
- Do NOT touch `app/pages/[[slug]].vue` or `../aequitas`.
- If the code differs from the excerpts, STOP and report.

## Verification

- **Mechanical**: `npx nuxt build` succeeds.
- **Feel check**: open `/`, scroll to "Year by year", slide the pointer along one year's bars:
  - Each bar and its letter brighten quickly (~136ms) and dim back on leave; nothing snaps.
  - The amber (busiest-month) bar stays amber on hover.
  - DevTools Animations panel at 10%: one `color` transition per hovered link, no `opacity` ones.
- **Done when**: no `transition` remains on `.brag-timeline-bars i`, and hovering produces a visible
  colour ease.
