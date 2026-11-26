<script setup lang="ts">
import { NuxtLink } from '#components';
import ThemeSwitch from '~/components/ae/ThemeSwitch.vue';

// Same key for every period, so the index stays mounted while switching.
definePageMeta({ key: 'bragdoc' });

const SKELETON_WIDTHS = [36, 92, 84, 61, 88, 70, 47];

const route = useRoute();
const theme = useThemeMode();
const { data: config } = await useFetch('/api/config');
const { data: docs } = await useFetch('/api/docs', { default: () => [] });

const slug = (filename: string) => filename.replace(/\.md$/, '');

/** `/` is the overview; every other path is one month. */
const isOverview = computed(() => !route.params.slug);
const filename = computed(() => {
    const requested = String(route.params.slug ?? '');
    if (!requested) return undefined;
    return requested.endsWith('.md') ? requested : `${requested}.md`;
});

const { data: doc, status } = await useAsyncData(
    () => `doc:${filename.value}`,
    () =>
        docs.value.some((d) => d.filename === filename.value)
            ? $fetch(`/api/docs/${encodeURIComponent(filename.value!)}`)
            : Promise.resolve(null),
);

function formatPeriod(period: string, opts: Intl.DateTimeFormatOptions) {
    const parts = String(period).split('-');
    if (parts.length < 2) return period;
    const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1);

    return date.toLocaleDateString('en-US', opts);
}

const formatLong = (period: string) =>
    formatPeriod(period, { month: 'long', year: 'numeric' });
const formatShort = (period: string) =>
    formatPeriod(period, { month: 'short', year: 'numeric' });

/** "Jan to Jul 2026", collapsing the year when both ends share it. */
const range = computed(() => {
    const list = docs.value;
    if (list.length === 0) return '';
    const newest = list[0].period;
    const oldest = list[list.length - 1].period;
    if (newest === oldest) return formatShort(newest);

    const sameYear = newest.slice(0, 4) === oldest.slice(0, 4);
    const from = sameYear
        ? formatPeriod(oldest, { month: 'short' })
        : formatShort(oldest);

    return `${from} to ${formatShort(newest)}`;
});

const authorName = computed(() => config.value?.name ?? '');
const monogram = computed(() =>
    authorName.value
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join(''),
);
const role = computed(() => docs.value.find((d) => d.role)?.role ?? '');
const busiest = computed(() =>
    Math.max(1, ...docs.value.map((d) => d.itemCount)),
);

/** Docs come newest first, so years and the months inside them do too. `cells` runs Jan to Dec, undefined where there is no doc. */
const years = computed(() => {
    const groups = new Map<string, typeof docs.value>();
    for (const d of docs.value) {
        const year = d.period.slice(0, 4);
        if (!groups.has(year)) groups.set(year, []);
        groups.get(year)!.push(d);
    }
    return [...groups].map(([year, months]) => ({
        year,
        months,
        total: months.reduce((sum, m) => sum + m.itemCount, 0),
        peak: months.reduce((a, b) => (b.itemCount > a.itemCount ? b : a)),
        cells: Array.from({ length: 12 }, (_, i) =>
            months.find((m) => Number(m.period.slice(5, 7)) === i + 1),
        ),
    }));
});
const activeYear = computed(
    () => doc.value?.period.slice(0, 4) ?? years.value[0]?.year,
);
const activeMonths = computed(
    () => years.value.find((y) => y.year === activeYear.value)?.months ?? [],
);
const formatMonth = (period: string) =>
    formatPeriod(period, { month: 'short' });
const MONTH_LETTERS = 'JFMAMJJASOND';

const monthIndex = (period: string) =>
    Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7));

/** The whole run of docs at a glance, for the overview. Only read when there is at least one doc. */
const career = computed(() => {
    const list = docs.value;
    const total = list.reduce((sum, d) => sum + d.itemCount, 0);
    const peak = list.reduce((a, b) => (b.itemCount > a.itemCount ? b : a));
    const bestYear = years.value.reduce((a, b) => (b.total > a.total ? b : a));
    let streak = 0;
    let run = 0;
    list.forEach((d, i) => {
        const follows =
            i > 0 &&
            monthIndex(list[i - 1].period) - monthIndex(d.period) === 1;
        run = follows ? run + 1 : 1;
        streak = Math.max(streak, run);
    });
    return {
        total,
        average: (total / list.length).toFixed(1),
        peak,
        bestYear,
        streak,
        oldest: list[list.length - 1],
        timeline: [...list].reverse(),
    };
});

const index = computed(() =>
    docs.value.findIndex((d) => d.filename === doc.value?.filename),
);
const meta = computed(() => docs.value[index.value]);
const isCurrent = computed(() => index.value === 0);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Newer sits above in the index, so ↑ goes newer and ↓ older. */
const newer = computed(() => docs.value[index.value - 1]);
const older = computed(() =>
    index.value === -1
        ? isOverview.value
            ? docs.value[0]
            : undefined
        : docs.value[index.value + 1],
);

/** The pager's cards, older first, each previewing its month by its lead. */
const pagerSteps = computed(() => [
    ...(older.value ? [{ rel: 'prev', doc: older.value }] : []),
    ...(newer.value ? [{ rel: 'next', doc: newer.value }] : []),
]);

/** The open month against its own year: items over the year's average, and its rank by items. */
const monthStats = computed(() => {
    const m = meta.value;
    const group = m && years.value.find((y) => y.year === m.period.slice(0, 4));
    if (!m || !group) return undefined;
    const diff = m.itemCount - group.total / group.months.length;
    const ranked = [...group.months].sort((a, b) => b.itemCount - a.itemCount);
    const evidence = (doc.value?.sections ?? [])
        .filter((s) => s.type === 'links')
        .reduce((n, s) => n + (s.content.match(/<a /g)?.length ?? 0), 0);
    return {
        year: group.year,
        diff: `${diff < 0 ? '\u2212' : '+'}${Math.abs(diff).toFixed(1)}`,
        // A brag doc only points out a month above its year's average; a quieter one gets no mark.
        above: diff >= 0.05,
        rank: ranked.findIndex((d) => d.filename === m.filename) + 1,
        of: group.months.length,
        evidence,
    };
});

/** `## 3. Leadership & Collaboration` → `#leadership-collaboration`, the anchor the index links to. */
const sections = computed(() =>
    (doc.value?.sections ?? []).map((section, i) => ({
        ...section,
        id:
            section.title
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || `section-${i + 1}`,
        label: String(section.number || i + 1).padStart(2, '0'),
    })),
);

// Hues between about 150 and 220 are light: aequitas darkens their fill so white text on it stays 4.5:1.
// Every month gets its own arrangement of the aurora: the seed turns its fields by the golden angle.
const accentStyle = computed(() => {
    const seed = `--ae-aurora-seed: ${doc.value ? monthIndex(doc.value.period) : 0}`;
    const hue = config.value?.accentHue;
    if (hue === undefined) return seed;
    const fill =
        hue >= 150 && hue <= 220
            ? `; --ae-accent-light: oklch(0.5 0.15 ${hue})`
            : '';
    return `${seed}; --ae-hue: ${hue}; --ae-neutral-hue: ${hue}${fill}`;
});

useHead({
    title: () =>
        doc.value
            ? `${formatLong(doc.value.period)} — ${authorName.value}`
            : authorName.value
              ? `${authorName.value} — Brag Doc`
              : 'Brag Doc',
    htmlAttrs: { style: accentStyle },
});

const activeSection = ref('');
let spy: IntersectionObserver | undefined;

/** Marks the section crossing the top quarter of the viewport, and keeps the active month in view on the mobile strip. */
function track() {
    activeSection.value = sections.value[0]?.id ?? '';
    // A navigation opens and closes years programmatically: settle those at once, so the scroll
    // below measures the final sidebar. Only a click on a year's summary animates.
    for (const a of document
        .querySelector('.sidebar')
        ?.getAnimations({ subtree: true }) ?? []) {
        a.finish();
    }
    // Both the sidebar and the phone strips; whichever is hidden ignores it.
    const current = document.querySelectorAll(
        '.sidebar [aria-current="page"], .brag-phone [aria-current]',
    );
    for (const el of current) {
        el.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    spy?.disconnect();
    spy = new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) activeSection.value = entry.target.id;
            }
        },
        { rootMargin: '0px 0px -75% 0px' },
    );
    for (const el of document.querySelectorAll('.brag-section')) {
        spy.observe(el);
    }
}

// The last section can't reach the top quarter, so the end of the page marks it instead.
function trackEnd() {
    const end =
        innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    if (end) activeSection.value = sections.value.at(-1)?.id ?? '';
}

// Month switches animate for pointer navigation only: not on the server-rendered first paint, and
// not for arrow-key steps, which are fast and repeated.
const motion = ref(false);

watch(
    () => doc.value?.filename,
    () => {
        track();
        if (doc.value) requestAnimationFrame(() => (motion.value = true));
    },
    { flush: 'post' },
);

/** Smooth only for in-page jumps, so a month switch still lands at the top at once. */
function jump(id: string) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
        .getElementById(id)
        ?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth' });
    history.replaceState(history.state, '', `#${id}`);
}

function handleKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const next =
        e.key === 'ArrowUp'
            ? newer.value
            : e.key === 'ArrowDown'
              ? older.value
              : undefined;
    if (!next) return;

    e.preventDefault();
    motion.value = false;
    navigateTo(`/${slug(next.filename)}`);
}

onMounted(() => {
    // Old bookmarks used hash routing (`/#2026-02`); section anchors stay as they are.
    const hash = location.hash.slice(1);
    if (location.pathname === '/' && /^\d{4}-\d{2}(\.md)?$/.test(hash)) {
        navigateTo(`/${slug(hash)}`, { replace: true });
    }

    document.addEventListener('keydown', handleKey);
    addEventListener('scroll', trackEnd, { passive: true });
    track();
    motion.value = true;
});

onUnmounted(() => {
    document.removeEventListener('keydown', handleKey);
    removeEventListener('scroll', trackEnd);
    spy?.disconnect();
});
</script>

<template>
    <a class="skip-link" href="#main">Skip to the month</a>

    <div class="shell brag-page" :data-motion="motion || undefined">
        <!-- Phones only: the sidebar would line up every month in one row, so phones get a header with
             a year strip and the open year's months instead. -->
        <header class="brag-phone">
            <div class="brag-phone-top">
                <NuxtLink
                    to="/"
                    class="brag-id"
                    :aria-current="isOverview ? 'page' : undefined"
                >
                    <span class="avatar" aria-hidden="true">
                        <img
                            v-if="config?.avatar"
                            :src="config.avatar"
                            alt=""
                        />
                        <template v-else>{{ monogram }}</template>
                    </span>
                    <strong>{{ authorName }}</strong>
                </NuxtLink>
                <ThemeSwitch v-model="theme" />
            </div>
            <nav aria-label="Years and months">
                <div class="scroll-x">
                    <NuxtLink
                        v-for="group in years"
                        :key="group.year"
                        :to="`/${slug(group.months[0].filename)}`"
                        :aria-current="
                            group.year === activeYear ? 'true' : undefined
                        "
                        >{{ group.year }}</NuxtLink
                    >
                </div>
                <div class="scroll-x">
                    <NuxtLink
                        v-for="entry in activeMonths"
                        :key="entry.filename"
                        :to="`/${slug(entry.filename)}`"
                        :aria-current="
                            entry.filename === doc?.filename
                                ? 'page'
                                : undefined
                        "
                        >{{ formatMonth(entry.period) }}</NuxtLink
                    >
                </div>
            </nav>
        </header>

        <nav class="sidebar" aria-label="Months">
            <NuxtLink
                to="/"
                class="brag-id"
                :aria-current="isOverview ? 'page' : undefined"
            >
                <span class="avatar" aria-hidden="true">
                    <img v-if="config?.avatar" :src="config.avatar" alt="" />
                    <template v-else>{{ monogram }}</template>
                </span>
                <div class="brag-id-text">
                    <strong>{{ authorName }}</strong>
                    <span v-if="role" class="text-s text-muted">{{
                        role
                    }}</span>
                </div>
            </NuxtLink>

            <p class="caption brag-range">{{ range }} · items per month</p>
            <!-- The newest year is always open; so is the one you're reading. -->
            <details
                v-for="(group, gi) in years"
                :key="group.year"
                :open="gi === 0 || group.year === activeYear"
            >
                <summary>
                    <span class="tabular">{{ group.year }}</span>
                    <span class="brag-spark" aria-hidden="true">
                        <span
                            v-for="(cell, m) in group.cells"
                            :key="m"
                            :style="{
                                '--share': (cell?.itemCount ?? 0) / busiest,
                            }"
                        ></span>
                    </span>
                    <span class="tabular"
                        >{{ group.total
                        }}<span class="sr-only"> items</span></span
                    >
                </summary>
                <NuxtLink
                    v-for="entry in group.months"
                    :key="entry.filename"
                    class="brag-month"
                    :to="`/${slug(entry.filename)}`"
                    :aria-current="
                        entry.filename === doc?.filename ? 'page' : undefined
                    "
                >
                    <span
                        >{{ formatMonth(entry.period)
                        }}<span class="sr-only"> {{ group.year }}</span></span
                    >
                    <span
                        class="brag-bar"
                        aria-hidden="true"
                        :style="{
                            '--share': entry.itemCount / busiest,
                        }"
                    ></span>
                    <span class="tabular"
                        >{{ entry.itemCount
                        }}<span class="sr-only"> items</span></span
                    >
                </NuxtLink>
            </details>

            <footer class="brag-foot">
                <ThemeSwitch v-model="theme" />
                <span v-if="config?.version" class="caption tabular"
                    >v{{ config.version }}</span
                >
            </footer>
        </nav>

        <main
            id="main"
            class="brag"
            tabindex="-1"
            :aria-busy="status === 'pending' || undefined"
        >
            <div
                v-if="status === 'pending'"
                class="brag-loading stack gap-4"
                aria-hidden="true"
            >
                <span
                    v-for="(width, i) in SKELETON_WIDTHS"
                    :key="i"
                    class="skeleton"
                    :class="{ 'brag-skeleton-title': i === 0 }"
                    :style="{ inlineSize: `${width}%` }"
                ></span>
            </div>

            <article v-else-if="doc" :key="doc.filename" class="brag-doc">
                <header class="brag-head">
                    <div class="page-header">
                        <div>
                            <h6 class="tabular">
                                {{ doc.period.slice(0, 4) }}
                            </h6>
                            <h1>
                                {{
                                    formatPeriod(doc.period, { month: 'long' })
                                }}
                            </h1>
                        </div>
                        <div class="cluster gap-3">
                            <span v-if="isCurrent" class="badge" data-dot
                                >Current</span
                            >
                            <div
                                class="btn-group"
                                role="group"
                                aria-label="Step through months"
                            >
                                <component
                                    :is="newer ? NuxtLink : 'button'"
                                    class="btn"
                                    data-icon
                                    data-size="s"
                                    :to="newer && `/${slug(newer.filename)}`"
                                    :disabled="!newer || undefined"
                                    :aria-label="
                                        newer
                                            ? `Newer: ${formatLong(newer.period)}`
                                            : 'No newer month'
                                    "
                                    ><i
                                        class="icon"
                                        data-icon="chevron-up"
                                        aria-hidden="true"
                                    ></i
                                ></component>
                                <component
                                    :is="older ? NuxtLink : 'button'"
                                    class="btn"
                                    data-icon
                                    data-size="s"
                                    :to="older && `/${slug(older.filename)}`"
                                    :disabled="!older || undefined"
                                    :aria-label="
                                        older
                                            ? `Older: ${formatLong(older.period)}`
                                            : 'No older month'
                                    "
                                    ><i
                                        class="icon"
                                        data-icon="chevron-down"
                                        aria-hidden="true"
                                    ></i
                                ></component>
                            </div>
                        </div>
                    </div>
                    <div
                        v-if="meta && monthStats"
                        class="stats brag-month-stats"
                    >
                        <div class="stat">
                            <b>{{ meta.itemCount }}</b>
                            <span
                                >Items
                                <span
                                    v-if="monthStats.above"
                                    class="delta"
                                    data-trend="up"
                                    >{{ monthStats.diff }} vs.
                                    {{ monthStats.year }} average</span
                                ></span
                            >
                        </div>
                        <div class="stat">
                            <b
                                >{{ monthStats.rank
                                }}<small>/{{ monthStats.of }}</small></b
                            >
                            <span>Busiest in {{ monthStats.year }}</span>
                        </div>
                        <div class="stat">
                            <b>{{ meta.sectionCount }}</b>
                            <span>{{
                                meta.sectionCount === 1 ? 'Section' : 'Sections'
                            }}</span>
                        </div>
                        <div v-if="monthStats.evidence" class="stat">
                            <b>{{ monthStats.evidence }}</b>
                            <span>Evidence links</span>
                        </div>
                    </div>
                </header>

                <div class="with-aside">
                    <div class="brag-body">
                        <section
                            v-for="section in sections"
                            :id="section.id"
                            :key="section.id"
                            class="brag-section"
                            :aria-labelledby="`${section.id}-title`"
                        >
                            <h2 :id="`${section.id}-title`">
                                <span class="brag-number tabular">{{
                                    section.label
                                }}</span>
                                <span>{{ section.title }}</span>
                            </h2>
                            <!-- Rendered server-side by markdown-it with html: false. -->
                            <div class="prose" v-html="section.content" />
                        </section>

                        <nav class="grid brag-pager" aria-label="Other months">
                            <article
                                v-for="step in pagerSteps"
                                :key="step.rel"
                                class="card"
                                data-interactive
                                :data-rel="step.rel"
                            >
                                <p class="caption">
                                    {{
                                        step.rel === 'prev' ? 'Older' : 'Newer'
                                    }}
                                </p>
                                <NuxtLink
                                    :to="`/${slug(step.doc.filename)}`"
                                    :rel="step.rel"
                                    >{{ formatLong(step.doc.period) }}</NuxtLink
                                >
                                <p class="text-s text-muted">
                                    {{ step.doc.lead }}
                                </p>
                            </article>
                        </nav>
                    </div>

                    <aside aria-label="Sections">
                        <nav class="toc brag-rail">
                            <ul class="scroll-x">
                                <li
                                    v-for="(section, i) in sections"
                                    :key="section.id"
                                    :style="{ '--i': i }"
                                >
                                    <a
                                        :href="`#${section.id}`"
                                        @click.prevent="jump(section.id)"
                                        :aria-current="
                                            section.id === activeSection
                                                ? 'true'
                                                : undefined
                                        "
                                        ><span class="brag-number tabular">{{
                                            section.label
                                        }}</span>
                                        {{ section.title }}</a
                                    >
                                </li>
                            </ul>
                        </nav>
                    </aside>
                </div>
            </article>

            <div v-else-if="isOverview && docs.length" class="brag-overview">
                <section class="hero" aria-labelledby="overview-title">
                    <p v-if="role" class="eyebrow">{{ role }}</p>
                    <h1 id="overview-title">
                        {{ career.total.toLocaleString('en-US') }} entries since
                        {{ formatLong(career.oldest.period) }}
                    </h1>
                </section>

                <!-- The newest month, in its own words: aequitas' testimonial, large. -->
                <section class="brag-latest" aria-label="Latest month">
                    <figure class="testimonial" data-size="l">
                        <blockquote>{{ docs[0].lead }}</blockquote>
                        <figcaption>
                            <span
                                ><b>{{ formatLong(docs[0].period) }}</b> The
                                latest month</span
                            >
                        </figcaption>
                    </figure>
                    <NuxtLink
                        class="btn"
                        data-variant="primary"
                        data-size="l"
                        :to="`/${slug(docs[0].filename)}`"
                        >Read {{ formatLong(docs[0].period) }}
                        <i
                            class="icon"
                            data-icon="arrow-right"
                            aria-hidden="true"
                        ></i
                    ></NuxtLink>
                </section>

                <!-- 4 x 2 from 64rem (2x2 + 2x1 + 1 + 1), 2 x 3 below (2 + 2 + 1 + 1): no empty cell either way. -->
                <section class="brag-bento" aria-label="At a glance">
                    <article class="card brag-bento-total">
                        <div class="stat">
                            <b>{{ career.average }}</b>
                            <span>Items a month on average</span>
                        </div>
                        <div class="brag-career" aria-hidden="true">
                            <span
                                v-for="entry in career.timeline"
                                :key="entry.filename"
                                :style="{
                                    '--share': entry.itemCount / busiest,
                                }"
                                :data-peak="
                                    entry === career.peak || undefined
                                "
                            ></span>
                        </div>
                    </article>
                    <article class="card brag-bento-peak" data-interactive>
                        <div class="stat">
                            <b>{{ career.peak.itemCount }}</b>
                            <span
                                >Items in
                                <NuxtLink
                                    :to="`/${slug(career.peak.filename)}`"
                                    >{{
                                        formatLong(career.peak.period)
                                    }}</NuxtLink
                                >, the busiest month</span
                            >
                        </div>
                    </article>
                    <article class="card">
                        <div class="stat">
                            <b>{{ career.streak }}</b>
                            <span>Months in a row, the longest run</span>
                        </div>
                    </article>
                    <article class="card">
                        <div class="stat">
                            <b>{{ career.bestYear.year }}</b>
                            <span
                                >Busiest year,
                                {{
                                    plural(career.bestYear.total, 'item')
                                }}</span
                            >
                        </div>
                    </article>
                </section>

                <!-- The heading stays put on the left while the years pass on the right. -->
                <section class="brag-timeline" aria-labelledby="timeline-title">
                    <h2 id="timeline-title">Year by year</h2>
                    <ol class="timeline brag-timeline-list">
                        <li
                            v-for="(group, gi) in years"
                            :key="group.year"
                            :data-tone="gi === 0 ? 'accent' : 'neutral'"
                        >
                            <time :datetime="group.year" class="tabular">{{
                                group.year
                            }}</time>
                            <div>
                                <b
                                    >{{ plural(group.total, 'item') }}, most in
                                    {{
                                        formatPeriod(group.peak.period, {
                                            month: 'long',
                                        })
                                    }}</b
                                >
                                <p>
                                    <NuxtLink
                                        class="brag-quote"
                                        :to="`/${slug(group.peak.filename)}`"
                                        ><q>{{ group.peak.lead }}</q></NuxtLink
                                    >
                                </p>
                                <div class="brag-timeline-bars">
                                    <template
                                        v-for="(cell, m) in group.cells"
                                        :key="m"
                                    >
                                        <NuxtLink
                                            v-if="cell"
                                            :to="`/${slug(cell.filename)}`"
                                            :style="{
                                                '--share':
                                                    cell.itemCount / busiest,
                                            }"
                                            :data-peak="
                                                cell === group.peak || undefined
                                            "
                                            :data-tip="`${formatMonth(cell.period)}: ${cell.itemCount}`"
                                            :aria-label="`${formatLong(cell.period)}, ${plural(cell.itemCount, 'item')}`"
                                            ><i></i
                                            ><span>{{
                                                MONTH_LETTERS[m]
                                            }}</span></NuxtLink
                                        >
                                        <span v-else aria-hidden="true"
                                            ><i></i
                                            ><span>{{
                                                MONTH_LETTERS[m]
                                            }}</span></span
                                        >
                                    </template>
                                </div>
                            </div>
                        </li>
                    </ol>
                </section>

                <footer class="footer brag-footer">
                    <p>
                        {{ range }}. Start from the beginning:
                        <NuxtLink :to="`/${slug(career.oldest.filename)}`">{{
                            formatLong(career.oldest.period)
                        }}</NuxtLink
                        >.
                    </p>
                </footer>
            </div>

            <div v-else class="empty">
                <i class="icon" data-icon="inbox" data-size="xl"></i>
                <template v-if="docs.length">
                    <h4>No brag doc for this month</h4>
                    <p>Pick a month from the index, or open the latest one.</p>
                    <NuxtLink
                        class="btn"
                        data-variant="primary"
                        data-size="s"
                        :to="`/${slug(docs[0].filename)}`"
                        >Open {{ formatLong(docs[0].period) }}</NuxtLink
                    >
                </template>
                <template v-else>
                    <h4>No brag docs yet</h4>
                    <p>
                        Add a <code>YYYY-MM.md</code> file to the brags folder
                        and reload.
                    </p>
                </template>
            </div>
        </main>
    </div>
</template>
