# Bragdoc Platform

## Concept & Vision

Personal brag doc website for **Oleg Kamlowski**. Each markdown file in `brags/` represents one period (e.g. `2026-02.md`). One month is shown at a time, with an index column switching between months.

## Design Language

Built on [aequitas](../aequitas), the shared CSS design language: golden-ratio scale, frosted glass where things float, flat tints where you click, light and dark following the OS. bragdocr adds only `app/assets/app.css` (unlayered, so it wins over aequitas' layers) and never hard-codes colour, space or type: everything is an `--ae-*` token.

- **Accent**: `ACCENT_HUE` sets `--ae-hue` and `--ae-neutral-hue` on `<html>` (default `75`, warm amber), so neutrals carry a whisper of the accent. Hues 150–220 get a darker fill so white text on it stays 4.5:1.
- **Theme**: Light / System / Dark switch at the foot of the index (top row on phones), remembered in the `ae-theme` cookie and rendered on the server, so the first paint is final.
- **Accent reveal**: a beat after load the accent crossfades from neutral, once per visit. One CSS animation on `:root` of aequitas' registered `--ae-accent-light` / `--ae-accent-dark`; ink, fills and aurora all derive from them. Reduced motion shortens `--ae-duration` to 1ms, which skips it.
- **Type**: aequitas' one family and scale, five roles. Month title `h1` at 4xl; section label `h2` at `l`, weight 560, under a mono accent number; entries at base with φ leading and `text-wrap: pretty`; context sub-bullets a quarter step down (base · φ^-¼, the same as aequitas' code size) and muted; index months and section links at `s` with tabular figures, captions at `xs`.
- **Transitions** (all on aequitas' `--ae-ease` and duration tokens): on load the month bars grow from zero in a 40ms stagger, in step with the reveal. A month opened by pointer fades and rises into place and its section links stagger in under it; arrow-key steps and the server-rendered first paint stay instant. The skeleton only fades in after 150ms, so fast loads never flash it. Section links smooth-scroll; a month switch lands at the top at once. Reduced motion keeps only the month fade.

## Layout & Structure

A document, not a dashboard: an index column that stays put, and the month as a ledger beside it.

- **Index** (sticky, full height, hairline on its end edge): avatar from `AVATAR_URL` (initials as fallback), name and role; the period range, captioned `items per month`; then one row per month, newest first: `Jul 2026`, a bar for how busy it was (items against the busiest month, which runs full length; no track, so it reads as an amount, not progress), the count. The open month expands to list its sections, and scroll-spy marks the one in view (the end of the page marks the last). Theme switch and version at the foot.
- **Month**: the month as `h1`, `Current` badge on the newest period, `N items across N sections`. Each section opens with a hairline; once the column is at least 40rem wide it becomes a ledger row, with the doc's two-digit number and title in a sticky 9rem label column and the entries beside it in `.prose`. Entries get accent square markers; sub-bullets read a step down and muted. The Evidence section is an aequitas `.list` of link rows.
- **Pager**: Older / Newer months as flat tinted blocks at the end of the month, where you finish reading. `ArrowUp` / `ArrowDown` do the same.
- **Phone** (under 48rem): the index becomes a header, with name and theme switch on one row and the months as a horizontal strip with the active one centred. Sections stack.
- **States**: skeleton while a month loads; empty state for no docs at all, or for an unknown month (with a link to the latest). A skip link jumps to the month.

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
- A section whose content is nothing but links (detected on the token stream, so labels keep their own inline markup) becomes `type: 'links'` and renders as an aequitas `.list` of link rows. Everything else is `type: 'items'`.
- Files sorted descending by period string

Rendering (`server/utils/markdown.ts`):

- `html: false` — raw HTML in a brag doc is escaped, never passed through, so a doc cannot inject markup
- aequitas styles the bare elements; tables get its `table` class
- Ticket keys (`SHAR-195`, any `ABC-123`) are wrapped in `.brag-key` so they never break at the hyphen
- `http(s)` links get `target="_blank" rel="noopener noreferrer"`; other schemes are left alone, and markdown-it's own link validation drops unsafe ones
- Fenced code keeps markdown-it's `language-*` class on the inner `<code>`

## Features & Interactions

- Path routing per period (`/2026-02`), server-rendered; `/` → newest period. Old `#2026-02` links redirect
- Section content is fetched per period from `/api/docs/:filename`
- `ArrowUp` / `ArrowDown` step through periods; section anchors (`/2026-06#evidence`) are linkable
- Page title tracks the period (`"February 2026 — Oleg Kamlowski"`)
- Skeleton shimmer while a period loads; empty state when `brags/` has no files or the month is unknown

## Configuration

Environment (`server/utils/config.ts`, validated with zod; `.env` is loaded in dev and by `npm start`):

- `AUTHOR_NAME` — required
- `PORT` — default `3000` (read by Nitro)
- `BRAGS_FOLDER` — default `./brags`
- `AVATAR_URL` — optional; avatar in the index, e.g. `https://github.com/<user>.png`
- `ACCENT_HUE` — optional `0`–`360`, default `75`

## API

- `GET /api/config` — `{ name, avatar, accentHue, version }`
- `GET /api/docs` — list of `DocMeta[]` (filename, name, role, period, sectionCount, itemCount) — used by the index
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
            "content": "<ul>...</ul>"
        }
    ]
}
```

## Technical Approach

**Stack**: Nuxt 4 (Vue + Nitro) + TypeScript. `markdown-it` for markdown, rendered on the server. One page component renders the index and the selected month. Styled with aequitas, consumed from its built `dist/` in the sibling checkout (`../aequitas`, or `AEQUITAS_DIST`), exactly like inanitas.

**File Structure**:

```
nuxt.config.ts    # aequitas stylesheets + @aequitas alias, head
app/
├── app.vue             # server-rendered theme, NuxtPage
├── pages/[[slug]].vue  # the whole UI — routing, render, formatting
├── components/ae/      # Segmented, ThemeSwitch (aequitas controls as Vue components)
├── composables/theme.ts  # theme mode from the ae-theme cookie
├── assets/app.css      # bragdoc's overrides on top of aequitas
server/
├── api/          # /api/config, /api/doc, /api/docs, /api/docs/full, /api/docs/:filename
├── utils/
│   ├── brags.ts      # document structure, file loading
│   ├── markdown.ts   # markdown-it instance, class hooks, evidence detection
│   ├── config.ts     # env schema
│   └── const.ts      # filename + section-number regexes
shared/
└── types.ts      # BragDoc, Section, DocMeta
templates/        # oauth2-proxy pages: a small inline subset of aequitas tokens (they load before sign-in,
├── sign_in.html  #   so they can't use the app's stylesheet); hue fixed at 75, keep in step with ACCENT_HUE;
├── error.html    #   theme follows the OS or the app's ae-theme cookie
brags/
└── YYYY-MM.md    # One file per period
```

**Dev**: `(cd ../aequitas && pnpm build)` once, then `npm run dev`. **Prod**: `npm run build && npm start` → `http://localhost:3000`. **Docker**: compose passes `../aequitas/dist` in as the `aequitas` build context.
