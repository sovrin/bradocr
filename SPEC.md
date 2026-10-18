# Bragdoc Platform

## Concept & Vision

Personal brag doc website for **Oleg Kamlowski**. Each markdown file in `brags/` represents one period (e.g. `2026-02.md`). The interface is a dark, terminal-inspired reading experience — one month shown at a time, a sidebar switching between months.

Design source: Claude Design project `b3dca574-c7c1-482e-944a-1161284a91aa` (`design_handoff_brag_doc/`). High fidelity — colors, typography, spacing and the accent reveal are intentional.

## Design Language

**Aesthetic Direction**: Dark editorial terminal — monospace headings and labels, sans body copy, a single warm accent.

**Color Palette**:

- Background: `#0b0b0a`
- Text: `#e8e6e1` (base), `#f3f1ec` (headings/emphasis), `#d9d7d1` (bullets)
- Muted text: `#c9c6bf` (section titles, evidence links), `#9c9a93` (sub-bullets, subtitle), `#a9a6a0` (inactive entry), `#6f6c64` (labels)
- Neutral (pre-reveal accent, sub-bullet marker): `#5f5c54`
- Accent: `oklch(75% 0.16 var(--accent-hue))`, hue default `75` (warm amber), overridable via `ACCENT_HUE`
- Inline code: `#e7d9b8` on `rgba(255,255,255,0.07)`; inside sub-bullets `#c9bd9c` on `rgba(255,255,255,0.06)`
- Borders/dividers: `rgba(255,255,255,0.08)`
- Hover: `rgba(255,255,255,0.06)`; active entry: `rgba(255,255,255,0.05)`
- Selection: `#3a2f1a` on `#fff`

**Typography**:

- Mono: `IBM Plex Mono` — name, month heading, sidebar, section numbers and titles, code, evidence links, badges (400/500/600/700)
- Sans: `IBM Plex Sans` — body copy (400/500/600)
- Loaded from Google Fonts

**Spatial System**:

- Masthead padding: `36px 56px 28px`, avatar 64×64 circle, `gap: 20px`
- Sidebar: `230px` fixed, padding `32px 20px`, right border
- Main: `padding: 44px 56px`, own scroll container
- Section gap `44px`, item gap `11px`, bullet text `15.5px`
- Compact density (≤1100px): `28px 40px` padding, `26px` / `6px` gaps, `14px` bullets

**Motion**:

- **Accent reveal**: every accent-carrying element (entry caret, section numbers, bullet markers, `CURRENT` badge, evidence arrows, inline links) starts at the neutral `#5f5c54` and transitions to the accent over `900ms ease`, triggered `250ms` after mount by `body.themed`. Implemented with a single `--theme` custom property — no per-element JS.
- No other animation; hover states are `0.15s`.
- `prefers-reduced-motion` collapses all transitions.

## Layout & Structure

Single page, one month at a time.

**Masthead** (full width, bottom border):

- Circular avatar from `AVATAR_URL`; falls back to a mono monogram of the author's initials in the accent color
- Name in mono 30px/600
- Subtitle: role + period range, e.g. `Senior Software Developer · Jan – Jul 2026` (year collapses on the left side when both ends share it)

**Sidebar** (`ENTRIES`):

- One row per period, newest first, labelled `Feb 2026`
- Active row: `rgba(255,255,255,0.05)` background, `›` caret in accent, label `#f3f1ec`/600
- Rows are links (`href="/2026-02"`) — keyboard focusable, middle-clickable
- Active row is scrolled into view (matters for the mobile strip)
- Version tag pinned to the sidebar foot

**Main content**:

- Month heading (mono 22px) + `CURRENT` pill for the newest period only
- One block per section: two-digit number in accent mono, uppercase mono title, hairline rule
- Bullet items: `▸` accent marker, 15.5px sans; sub-bullets indented with a `·` marker in `#5f5c54`, 13.5px, muted
- The Evidence section renders as a column of `→` links in mono instead of bullets

**Responsive**:

- ≤1100px: compact density
- ≤768px: sidebar becomes a sticky horizontally-scrolling entry strip above the content; document scrolls normally instead of the main pane

## Markdown Format

One file per period in `brags/`, named `YYYY-MM.md`:

```md
# Brag Doc

**Role:** Senior Software Developer
**Period:** 2026-03

## 1. Key Wins

- Led the redesign of the main dashboard...
    - Sub-point, indented four spaces

## 2. Technical Impact

- Reduced build time by 40%...

## 3. Leadership & Collaboration

- Mentored two junior developers...

## 4. Ownership & Initiative

- Proposed and drove adoption of...

## 5. Growth & Feedback

- Completed advanced TypeScript...

## 6. Evidence

[Category API PR](https://github.com/org/repo/pull/112)
[Header API PR](https://github.com/org/repo/pull/197)
```

**Parsing** — full CommonMark via `markdown-it` (`server/utils/markdown.ts`), plus the tables and strikethrough of its default preset and `linkify` for bare URLs. Anything valid markdown works in a section body: headings, ordered and loose lists, arbitrary nesting, blockquotes, fenced code, tables, rules, images, reference links, entities.

Document structure (`server/utils/brags.ts`):

- Name comes from `AUTHOR_NAME`
- `**Role:** Value` → role metadata
- `**Period:** Value` → period metadata (e.g. `2026-02`)
- Every level-2 heading starts a section; the body is everything up to the next one, sliced by line from the source and rendered as markdown in its own right
- `## 3. Title` → number `3`, title `Title`. An unnumbered `## Title` falls back to its position.
- A section whose content is nothing but links (detected on the token stream, so labels keep their own inline markup) becomes `type: 'links'` and renders as the evidence arrow column. Everything else is `type: 'items'`.
- Files sorted descending by period string

Rendering (`server/utils/markdown.ts`):

- `html: false` — raw HTML in a brag doc is escaped, never passed through, so a doc cannot inject markup
- Class hooks on the token renderer: `brag-list` (ul), `brag-ol` (ol), `brag-code` (inline code), `brag-quote`, `brag-table`, `brag-rule`, `brag-image`, `brag-link`
- `http(s)` links get `target="_blank" rel="noopener noreferrer"`; other schemes are left alone, and markdown-it's own link validation drops unsafe ones
- Fenced code keeps markdown-it's `language-*` class on the inner `<code>`

## Features & Interactions

- Path routing per period (`/2026-02`), server-rendered; `/` → newest period. Old `#2026-02` links redirect
- Section content is fetched per period from `/api/docs/:filename`
- `ArrowUp` / `ArrowDown` step through periods
- Page title tracks the period (`"February 2026 — Oleg Kamlowski"`)
- Skeleton shimmer while a period loads; empty state when `brags/` has no files

## Configuration

Environment (`server/utils/config.ts`, validated with zod; `.env` is loaded in dev and by `npm start`):

- `AUTHOR_NAME` — required
- `PORT` — default `3000` (read by Nitro)
- `BRAGS_FOLDER` — default `./brags`
- `AVATAR_URL` — optional; masthead avatar, e.g. `https://github.com/<user>.png`
- `ACCENT_HUE` — optional `0`–`360`, default `75`

## API

- `GET /api/config` — `{ name, avatar, accentHue, version }`
- `GET /api/docs` — list of `DocMeta[]` (filename, name, role, period, sectionCount, itemCount) — used by the sidebar and masthead
- `GET /api/docs/:filename` — single `BragDoc` by filename — used by the main pane
- `GET /api/docs/full` — list of full `BragDoc[]` with sections (unused by frontend)
- `GET /api/doc` — latest doc only (legacy)

```json
{
    "filename": "2026-02.md",
    "title": "Brag Doc — Oleg Kamlowski",
    "name": "Oleg Kamlowski",
    "role": "Senior Software Developer",
    "period": "2026-02",
    "sections": [
        {
            "number": 1,
            "title": "Key Wins",
            "type": "items",
            "content": "<ul class=\"brag-list\">...</ul>"
        }
    ]
}
```

## Technical Approach

**Stack**: Nuxt 4 (Vue + Nitro) + TypeScript. `markdown-it` for markdown, rendered on the server. One page component renders masthead, sidebar and the selected period.

**File Structure**:

```
nuxt.config.ts    # head (fonts), global stylesheet
app/
├── pages/[[slug]].vue  # the whole UI — routing, render, formatting
├── assets/style.css    # All styles, design tokens as custom properties
server/
├── api/          # /api/config, /api/doc, /api/docs, /api/docs/full, /api/docs/:filename
├── utils/
│   ├── brags.ts      # document structure, file loading
│   ├── markdown.ts   # markdown-it instance, class hooks, evidence detection
│   ├── config.ts     # env schema
│   └── const.ts      # filename + section-number regexes
shared/
└── types.ts      # BragDoc, Section, DocMeta
templates/
├── sign_in.html  # oauth2-proxy sign-in page
├── error.html    # oauth2-proxy error page
brags/
└── YYYY-MM.md    # One file per period
```

**Dev**: `npm run dev`. **Prod**: `npm run build && npm start` → `http://localhost:3000`
