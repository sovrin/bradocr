<script setup lang="ts">
import ThemeSwitch from '~/components/ae/ThemeSwitch.vue';

// Same key for every period, so the index stays mounted while switching.
definePageMeta({ key: 'bragdoc' });

const SKELETON_WIDTHS = [36, 92, 84, 61, 88, 70, 47];

const route = useRoute();
const theme = useThemeMode();
const { data: config } = await useFetch('/api/config');
const { data: docs } = await useFetch('/api/docs', { default: () => [] });

const slug = (filename: string) => filename.replace(/\.md$/, '');

const filename = computed(() => {
    const requested = String(route.params.slug ?? '');
    if (!requested) return docs.value[0]?.filename;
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

/** "Jan – Jul 2026", collapsing the year when both ends share it. */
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

    return `${from} – ${formatShort(newest)}`;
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

const index = computed(() =>
    docs.value.findIndex((d) => d.filename === doc.value?.filename),
);
const meta = computed(() => docs.value[index.value]);
const isCurrent = computed(() => index.value === 0);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Newer sits above in the index, so ↑ goes newer and ↓ older. */
const newer = computed(() => docs.value[index.value - 1]);
const older = computed(() =>
    index.value === -1 ? undefined : docs.value[index.value + 1],
);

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
const accentStyle = computed(() => {
    const hue = config.value?.accentHue;
    if (hue === undefined) return '';
    const fill =
        hue >= 150 && hue <= 220
            ? `; --ae-accent-light: oklch(0.5 0.15 ${hue})`
            : '';
    return `--ae-hue: ${hue}; --ae-neutral-hue: ${hue}${fill}`;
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

const indexEl = ref<HTMLElement>();
const activeSection = ref('');
let spy: IntersectionObserver | undefined;

/** Marks the section crossing the top quarter of the viewport, and keeps the active month in view on the mobile strip. */
function track() {
    activeSection.value = sections.value[0]?.id ?? '';
    indexEl.value
        ?.querySelector('[aria-current="page"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'center' });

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

    <div class="brag-page" :data-motion="motion || undefined">
        <aside ref="indexEl" class="brag-index" aria-label="Brag doc">
            <header class="brag-id">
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
                <ThemeSwitch v-model="theme" class="brag-theme-top" />
            </header>

            <nav class="toc brag-months" aria-label="Months">
                <p class="caption brag-range">{{ range }} · items per month</p>
                <ul>
                    <li v-for="(entry, i) in docs" :key="entry.filename">
                        <NuxtLink
                            :to="`/${slug(entry.filename)}`"
                            :aria-current="
                                entry.filename === doc?.filename
                                    ? 'page'
                                    : undefined
                            "
                        >
                            <span>{{ formatShort(entry.period) }}</span>
                            <span
                                class="brag-bar"
                                aria-hidden="true"
                                :style="{
                                    '--share': entry.itemCount / busiest,
                                    '--i': i,
                                }"
                            ></span>
                            <span class="tabular"
                                >{{ entry.itemCount
                                }}<span class="sr-only"> items</span></span
                            >
                        </NuxtLink>
                        <ul
                            v-if="entry.filename === doc?.filename"
                            class="brag-chapters"
                        >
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
                                    >{{ section.title }}</a
                                >
                            </li>
                        </ul>
                    </li>
                </ul>
            </nav>

            <footer class="brag-index-foot">
                <ThemeSwitch v-model="theme" />
                <span v-if="config?.version" class="caption tabular"
                    >v{{ config.version }}</span
                >
            </footer>
        </aside>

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
                    <h1>{{ formatLong(doc.period) }}</h1>
                    <p class="brag-head-meta">
                        <span v-if="isCurrent" class="badge" data-dot
                            >Current</span
                        >
                        <span v-if="meta" class="tabular"
                            >{{ plural(meta.itemCount, 'item') }} across
                            {{ plural(meta.sectionCount, 'section') }}</span
                        >
                    </p>
                </header>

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

                <nav class="brag-pager" aria-label="Other months">
                    <NuxtLink
                        v-if="older"
                        :to="`/${slug(older.filename)}`"
                        rel="prev"
                    >
                        <span class="caption"
                            ><i
                                class="icon"
                                data-icon="arrow-down"
                                data-size="s"
                                aria-hidden="true"
                            ></i>
                            Older</span
                        >
                        <span>{{ formatLong(older.period) }}</span>
                    </NuxtLink>
                    <NuxtLink
                        v-if="newer"
                        :to="`/${slug(newer.filename)}`"
                        rel="next"
                        data-newer
                    >
                        <span class="caption"
                            >Newer
                            <i
                                class="icon"
                                data-icon="arrow-up"
                                data-size="s"
                                aria-hidden="true"
                            ></i
                        ></span>
                        <span>{{ formatLong(newer.period) }}</span>
                    </NuxtLink>
                </nav>
            </article>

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
