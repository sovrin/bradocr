<script setup lang="ts">
import BragMonth from '~/components/brag/Month.vue';
import BragOverview from '~/components/brag/Overview.vue';
import BragPhoneHeader from '~/components/brag/PhoneHeader.vue';
import BragSidebar from '~/components/brag/Sidebar.vue';

// Same key for every period, so the index stays mounted while switching.
definePageMeta({ key: 'bragdoc' });

const SKELETON_WIDTHS = [36, 92, 84, 61, 88, 70, 47];

const route = useRoute();
const { data: config } = await useFetch('/api/config');
const { data: docs } = await useFetch('/api/docs', { default: () => [] });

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

const authorName = computed(() => config.value?.name ?? '');
const role = computed(() => docs.value.find((d) => d.role)?.role ?? '');
const range = computed(() => periodRange(docs.value));
const busiest = computed(() =>
    Math.max(1, ...docs.value.map((d) => d.itemCount)),
);
const years = computed(() => groupByYear(docs.value));
const activeYear = computed(
    () => doc.value?.period.slice(0, 4) ?? years.value[0]?.year,
);

const index = computed(() =>
    docs.value.findIndex((d) => d.filename === doc.value?.filename),
);
const meta = computed(() => docs.value[index.value]);
const metaGroup = computed(() =>
    years.value.find((y) => y.year === meta.value?.period.slice(0, 4)),
);

/** Newer sits above in the index, so ↑ goes newer and ↓ older. */
const newer = computed(() => docs.value[index.value - 1]);
const older = computed(() =>
    index.value === -1
        ? isOverview.value
            ? docs.value[0]
            : undefined
        : docs.value[index.value + 1],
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

/** Keeps the current month in view in the sidebar and on the phone strip. */
function revealCurrent() {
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
}

// Month switches animate for pointer navigation only: not on the server-rendered first paint, and
// not for arrow-key steps, which are fast and repeated.
const motion = ref(false);

watch(
    () => doc.value?.filename,
    () => {
        revealCurrent();
        if (doc.value) requestAnimationFrame(() => (motion.value = true));
    },
    { flush: 'post' },
);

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
    revealCurrent();
    motion.value = true;
});

onUnmounted(() => {
    document.removeEventListener('keydown', handleKey);
});
</script>

<template>
    <a class="skip-link" href="#main">Skip to the month</a>

    <div class="shell brag-page" :data-motion="motion || undefined">
        <BragPhoneHeader
            :years="years"
            :name="authorName"
            :avatar="config?.avatar"
            :is-overview="isOverview"
            :active-year="activeYear"
            :current-file="doc?.filename"
        />

        <BragSidebar
            :years="years"
            :busiest="busiest"
            :range="range"
            :name="authorName"
            :avatar="config?.avatar"
            :role="role"
            :version="config?.version"
            :is-overview="isOverview"
            :active-year="activeYear"
            :current-file="doc?.filename"
        />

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

            <BragMonth
                v-else-if="doc"
                :key="doc.filename"
                :doc="doc"
                :meta="meta"
                :group="metaGroup"
                :newer="newer"
                :older="older"
                :is-current="index === 0"
            />

            <BragOverview
                v-else-if="isOverview && docs.length"
                :docs="docs"
                :years="years"
                :busiest="busiest"
                :role="role"
                :range="range"
            />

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
