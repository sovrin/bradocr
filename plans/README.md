# Animation plans

Written by `improve-animations` on 2026-11-12 against commit 6a7e936 plus uncommitted working-tree changes.

| # | Plan | Severity | Status |
|---|------|----------|--------|
| 001 | [Drop the section-link stagger under reduced motion](001-rail-stagger-reduced-motion.md) | MEDIUM | DONE |
| 002 | [Make the year-bar hover transition match what changes](002-timeline-bar-hover-transition.md) | LOW | DONE |
| 003 | [Let sidebar years open and close instead of jumping](003-sidebar-year-expand.md) | LOW | DONE |

## Order

001 → 002 → 003. None depends on another; 001 and 002 are small, so do them first. 003 touches both
`app.css` and `[[slug]].vue` and needs the most feel-checking.

## Not planned (from the audit)

- Month-bar tooltips re-delay on each bar in a row: LOW, needs a feel-check first.
- Accent reveal still on `templates/sign_in.html` and `templates/error.html`: a cohesion call, not a defect.
