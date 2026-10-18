<script setup lang="ts">
// Same key for every period, so masthead and sidebar stay mounted while switching.
definePageMeta({ key: 'bragdoc' });

const THEME_REVEAL_DELAY = 250;

const route = useRoute();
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
const authorMeta = computed(() =>
    [docs.value.find((d) => d.role)?.role ?? '', range.value]
        .filter(Boolean)
        .join(' · '),
);
const isCurrent = computed(() => docs.value[0]?.filename === doc.value?.filename);

useHead({
    title: () =>
        doc.value
            ? `${formatLong(doc.value.period)} — ${authorName.value}`
            : authorName.value
              ? `${authorName.value} — Brag Doc`
              : 'Brag Doc',
    htmlAttrs: {
        style: () =>
            config.value ? `--accent-hue: ${config.value.accentHue}` : '',
    },
});

const mainEl = ref<HTMLElement>();
const listEl = ref<HTMLElement>();

watch(
    () => doc.value?.filename,
    () => {
        if (mainEl.value) mainEl.value.scrollTop = 0;
        // Keeps the active entry visible in the horizontal strip on mobile.
        listEl.value
            ?.querySelector('.entry.active')
            ?.scrollIntoView({ block: 'nearest', inline: 'center' });
    },
    { flush: 'post' },
);

function handleKey(e: KeyboardEvent) {
    if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')
    ) {
        return;
    }

    const index = docs.value.findIndex(
        (d) => d.filename === doc.value?.filename,
    );
    if (index === -1) return;

    const next = docs.value[index + (e.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;

    e.preventDefault();
    navigateTo(`/${slug(next.filename)}`);
}

onMounted(() => {
    // Old bookmarks used hash routing (`#2026-02`).
    const hash = location.hash.slice(1);
    if (hash) navigateTo(`/${slug(hash)}`, { replace: true });

    document.addEventListener('keydown', handleKey);
    setTimeout(
        () => document.body.classList.add('themed'),
        THEME_REVEAL_DELAY,
    );
});

onUnmounted(() => document.removeEventListener('keydown', handleKey));
</script>

<template>
    <div class="app">
        <header class="masthead">
            <div class="avatar">
                <img v-if="config?.avatar" :src="config.avatar" alt="" />
                <span v-else class="avatar-monogram">{{ monogram }}</span>
            </div>
            <div class="masthead-text">
                <h1 class="author-name">{{ authorName }}</h1>
                <p class="author-meta">{{ authorMeta }}</p>
            </div>
        </header>

        <div class="body">
            <nav class="sidebar" aria-label="Entries">
                <p class="sidebar-label">Entries</p>
                <div ref="listEl" class="entry-list">
                    <NuxtLink
                        v-for="entry in docs"
                        :key="entry.filename"
                        class="entry"
                        :class="{ active: entry.filename === doc?.filename }"
                        :to="`/${slug(entry.filename)}`"
                    >
                        <span class="entry-caret" aria-hidden="true">{{
                            entry.filename === doc?.filename ? '›' : ''
                        }}</span>
                        <span class="entry-label">{{
                            formatShort(entry.period)
                        }}</span>
                    </NuxtLink>
                </div>
                <div class="sidebar-foot">
                    {{ config?.version ? `v${config.version}` : '' }}
                </div>
            </nav>

            <main ref="mainEl" class="main">
                <div
                    v-if="status === 'pending'"
                    class="skeleton"
                    aria-busy="true"
                    aria-label="Loading"
                >
                    <div v-for="i in 6" :key="i" class="skeleton-row" />
                </div>

                <template v-else-if="doc">
                    <div class="month-head">
                        <h2 class="month-label">
                            {{ formatLong(doc.period) }}
                        </h2>
                        <span v-if="isCurrent" class="month-badge"
                            >Current</span
                        >
                    </div>
                    <section
                        v-for="(section, i) in doc.sections"
                        :key="i"
                        class="section"
                    >
                        <div class="section-header">
                            <span class="section-number">{{
                                String(section.number || i + 1).padStart(2, '0')
                            }}</span>
                            <h3 class="section-title">{{ section.title }}</h3>
                        </div>
                        <!-- Rendered server-side by markdown-it with html: false. -->
                        <div class="section-body" v-html="section.content" />
                    </section>
                </template>

                <div v-else class="empty">
                    No brag docs yet
                    <div class="empty-hint">
                        Add markdown files to your brags folder
                    </div>
                </div>
            </main>
        </div>
    </div>
</template>
