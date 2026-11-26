# 003 — Let sidebar years open and close instead of jumping

- **Status**: DONE (2026-11-26)
- **Commit**: 6a7e936 (plus uncommitted working-tree changes from 2026-11-12; cite by code, not only by line)
- **Severity**: LOW (missed opportunity)
- **Category**: Missed opportunities
- **Estimated scope**: 2 files, ~25 lines

## Problem

The sidebar lists one `<details>` per year (newest open). Clicking a year's summary shows or hides its
twelve month rows **in one frame**, pushing every year below down or up, while two things beside
it *do* animate over 220ms: aequitas rotates the summary chevron, and the year's mini chart
(`.brag-spark`) fades out:

```css
/* app/assets/app.css:54 — current */
.brag-spark {
    /* … */
    transition: opacity var(--ae-duration) var(--ae-ease);
    /* … */
    /* Open, the month rows below say the same in more detail. */
    [open] > summary > & {
        opacity: 0;
    }
}
```

```vue
<!-- app/pages/[[slug]].vue:379 — current -->
<details
    v-for="(group, gi) in years"
    :key="group.year"
    :open="gi === 0 || group.year === activeYear"
>
```

The years also open/close **programmatically** when you navigate to a month in another year (the
`:open` binding). Right after that, `track()` scrolls the current month into view in the sidebar:

```ts
// app/pages/[[slug]].vue:217 — current (excerpt)
function track() {
    activeSection.value = sections.value[0]?.id ?? '';
    // Both the sidebar and the phone strips; whichever is hidden ignores it.
    const current = document.querySelectorAll(
        '.sidebar [aria-current="page"], .brag-phone [aria-current]',
    );
    for (const el of current) {
        el.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    // …
```

If the height animated there too, `scrollIntoView` would measure mid-transition and land wrong.

## Target

1. A user clicking a year summary sees the month rows grow/shrink over the same 220ms as the chevron
   and the sparkline: `block-size` from `0` to `auto` on `::details-content`, the platform's
   pattern, the same one aequitas' own `.accordion` uses.
2. Programmatic opens/closes (navigation) snap, so the sidebar scroll lands correctly.
3. Reduced motion: no height animation.
4. Browsers without `interpolate-size` / `::details-content` keep today's instant behaviour.

```css
/* target, add to app/assets/app.css directly after the `.sidebar details > summary { … }` block (line 38) */
/* A year opens and closes in step with its chevron and sparkline instead of jumping. aequitas'
   .accordion pattern; browsers without interpolate-size keep the instant toggle. */
.sidebar details {
    interpolate-size: allow-keywords;

    &::details-content {
        block-size: 0;
        overflow: clip;
        overflow-clip-margin: 4px;
        transition:
            block-size var(--ae-duration) var(--ae-ease),
            content-visibility var(--ae-duration) allow-discrete;

        @media (prefers-reduced-motion: reduce) {
            transition: none;
        }
    }

    &[open]::details-content {
        block-size: auto;
    }
}
```

`overflow-clip-margin: 4px` keeps the month links' focus rings visible, as aequitas does.

```ts
// target, app/pages/[[slug]].vue, at the top of the sidebar part of track()
function track() {
    activeSection.value = sections.value[0]?.id ?? '';
    // A navigation opens and closes years programmatically: settle those at once, so the scroll
    // below measures the final sidebar. Only a click on a year's summary animates.
    for (const a of document.querySelector('.sidebar')?.getAnimations({ subtree: true }) ?? []) {
        a.finish();
    }
    // Both the sidebar and the phone strips; whichever is hidden ignores it.
    const current = document.querySelectorAll(
        '.sidebar [aria-current="page"], .brag-phone [aria-current]',
    );
    // … rest unchanged
```

`getAnimations()` flushes style, so the transitions that the `:open` change just started exist and
are finished before `scrollIntoView` runs. `{ subtree: true }` includes pseudo-elements, which is
where the `::details-content` transitions live.

## Repo conventions to follow

- Tokens only: `--ae-duration` (0.22s), `--ae-ease` (`cubic-bezier(.2, 0, 0, 1)`). These match the
  chevron (aequitas `.sidebar details > summary:after { transition: rotate var(--ae-duration) var(--ae-ease) }`)
  and `.brag-spark`, so all three move together.
- Exemplar: aequitas `.accordion` `&::details-content` (../aequitas/dist/aequitas.css:3121), the same
  rule set, read-only reference.
- CSS nesting and one-line "why" comments above rules, as in the rest of `app.css`.

## Steps

1. In `app/assets/app.css`, after the closing `}` of `.sidebar details > summary { … }` (starts line 38),
   add the target CSS block with its comment.
2. In `app/pages/[[slug]].vue`, in `function track()` (line 217), insert the comment and the
   `for (const a of … getAnimations({ subtree: true }) …) a.finish();` loop right after the
   `activeSection.value = …` line, before `const current = …`.

## Boundaries

- Do NOT change the `:open` binding, the summary layout, `.brag-spark`, or the phone header
  (`.brag-phone` has no `<details>`).
- Do NOT edit `../aequitas`.
- Do NOT animate anything other than `block-size` / `content-visibility` on `::details-content`.
- If the code differs from the excerpts, STOP and report.

## Verification

- **Mechanical**: `npx nuxt build` succeeds; no new console errors on `/` and `/2026-10`.
- **Feel check** (Chrome 129+, sidebar visible at ≥ 48rem width):
  - Click the `2025` summary: its months grow open over ~220ms; chevron and sparkline move in step;
    years below slide down rather than jump. Click again: it closes the same way.
  - Click quickly twice: the second click reverses from where it is (transitions retarget), no
    restart from zero.
  - From `/2026-10`, click a month in another open-able year via the overview or pager (e.g. an
    "older" pager card into a different year): the sidebar snaps, and the current month row is in
    view, not cut off.
  - Arrow keys ↑/↓ across a year boundary: same snap, row stays in view.
  - Tab through month links in an open year: focus rings are not clipped.
  - DevTools Rendering → reduced motion: summary clicks toggle instantly.
  - Safari/Firefox: toggling still works instantly (graceful fallback).
- **Done when**: summary clicks animate height in Chrome, navigations never leave the current month
  row out of view, and reduced motion is instant.

## Execution note (2026-11-26)

The target CSS as written did not animate: aequitas sets `.sidebar details { display: contents }`, so
`::details-content` is a flex item of the column-flex sidebar, and a flex item's automatic minimum
height (its content) overrode `block-size: 0`. Shipped with `flex: none; min-block-size: 0;` added to
`::details-content` (no shrinking either, because the sidebar scrolls). Measured in headless Chromium: open
eases 580→976px over ~220ms, close reverses, a mid-way click retargets, pager and arrow-key navigation
into another year snap with the current month in view, and reduced motion is instant.
