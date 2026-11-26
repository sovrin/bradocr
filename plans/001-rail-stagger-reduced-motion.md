# 001 — Drop the section-link stagger under reduced motion

- **Status**: DONE (2026-11-26)
- **Commit**: 6a7e936 (plus uncommitted working-tree changes from 2026-11-12; cite by code, not only by line)
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 file, ~6 lines

## Problem

When a month is opened by pointer, its section links (the numbered rail beside or above the ledger)
fade and drop in with a 30ms stagger:

```css
/* app/assets/app.css:595 — current, nested inside `.brag-page[data-motion] { … }` (line 583) */
    & .brag-rail a {
        transition:
            color var(--ae-duration) var(--ae-ease),
            opacity var(--ae-duration) var(--ae-ease) calc(var(--i) * 30ms),
            translate var(--ae-duration) var(--ae-ease) calc(var(--i) * 30ms);

        @starting-style {
            opacity: 0;
            translate: 0 calc(var(--ae-space-1) * -1);
        }
    }
```

Under `prefers-reduced-motion: reduce`, the aequitas design system sets `--ae-duration: 1ms`, but the
per-link delay `calc(var(--i) * 30ms)` survives. Result: the links appear one after another with hard
cuts (0, 30, 60 … ms), which is more jarring than either a fade or no motion. The existing
reduced-motion block only covers the month article:

```css
/* app/assets/app.css:608 — current */
/* Reduced motion keeps the fade, which tells you the month changed, and drops the movement. */
@media (prefers-reduced-motion: reduce) {
    .brag-page[data-motion] .brag-doc {
        transition: opacity 150ms ease;
    }
}
```

## Target

Under reduced motion the rail links get the same treatment as the article: one 150ms opacity fade,
all at once, no delay, no movement. Hover/active colour feedback stays.

```css
/* target, replaces the block at app/assets/app.css:608 */
/* Reduced motion keeps the fade, which tells you the month changed, and drops the movement and the stagger. */
@media (prefers-reduced-motion: reduce) {
    .brag-page[data-motion] .brag-doc {
        transition: opacity 150ms ease;
    }

    .brag-page[data-motion] .brag-rail a {
        transition:
            color var(--ae-duration) var(--ae-ease),
            opacity 150ms ease;
    }
}
```

The selector `.brag-page[data-motion] .brag-rail a` has the same specificity as the nested rule and
comes later in the file, so it wins. The `@starting-style` `translate` is harmless once `translate`
is no longer transitioned: it simply starts at its final value.

## Repo conventions to follow

- Motion uses aequitas tokens `--ae-duration` (0.22s) and `--ae-ease` (`cubic-bezier(.2, 0, 0, 1)`);
  the reduced-motion fallback in this file is the literal `opacity 150ms ease`. Copy it exactly.
- Exemplar: the `.brag-doc` rule in the same media block (app/assets/app.css:610).

## Steps

1. In `app/assets/app.css`, find the `@media (prefers-reduced-motion: reduce)` block that contains
   `.brag-page[data-motion] .brag-doc` (around line 609).
2. Replace that whole block (comment line included) with the target block above.

## Boundaries

- Do NOT touch the non-reduced rule at line 595 or `--i` in `app/pages/[[slug]].vue`.
- Do NOT touch anything under `../aequitas`.
- Motion properties only; no markup changes; no new dependencies.
- If the code at the cited spots differs from the excerpts, STOP and report.

## Verification

- **Mechanical**: `npx nuxt build` completes without CSS errors.
- **Feel check**: run the dev server (`.claude/launch.json`, config `bragdocr`), open any month,
  then in DevTools > Rendering set "Emulate CSS prefers-reduced-motion: reduce":
  - Click another month in the sidebar: the section links appear together in one soft fade, with no
    sequence and no vertical movement.
  - Turn the emulation off and repeat: the original staggered drop-in is unchanged.
  - Hover a section link in both modes: the colour change still happens.
- **Done when**: with reduced motion on, every rail link reaches full opacity at the same moment
  (Animations panel at 10% shows one group with no offsets).
