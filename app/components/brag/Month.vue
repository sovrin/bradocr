<script setup lang="ts">
import { NuxtLink } from '#components';
import type { BragDoc, DocMeta } from '#shared/types';
import type { YearGroup } from '~/utils/brags';

/** <BragMonth :key="doc.filename" :doc … />
 *  One month: header with newer/older, its stats against its year, the sections as a ledger, the
 *  pager, and the sections rail with scroll-spy. Key it by filename, so each month mounts fresh. */
const props = defineProps<{
    doc: BragDoc;
    /** The month's entry in the index; missing only while the index and the doc disagree. */
    meta?: DocMeta;
    group?: YearGroup;
    newer?: DocMeta;
    older?: DocMeta;
    isCurrent: boolean;
}>();

/** The pager's cards, older first, each previewing its month by its lead. */
const pagerSteps = computed(() => [
    ...(props.older ? [{ rel: 'prev', doc: props.older }] : []),
    ...(props.newer ? [{ rel: 'next', doc: props.newer }] : []),
]);

/** The month against its own year: items over the year's average, and its rank by items. */
const monthStats = computed(() => {
    const { meta: m, group } = props;
    if (!m || !group) return undefined;
    const diff = m.itemCount - group.total / group.months.length;
    const ranked = [...group.months].sort((a, b) => b.itemCount - a.itemCount);
    const evidence = props.doc.sections
        .filter((s) => s.type === 'links')
        .reduce((n, s) => n + (s.content.match(/<a /g)?.length ?? 0), 0);
    return {
        year: group.year,
        diff: `${diff < 0 ? '−' : '+'}${Math.abs(diff).toFixed(1)}`,
        // A brag doc only points out a month above its year's average; a quieter one gets no mark.
        above: diff >= 0.05,
        rank: ranked.findIndex((d) => d.filename === m.filename) + 1,
        of: group.months.length,
        evidence,
    };
});

/** `## 3. Leadership & Collaboration` → `#leadership-collaboration`, the anchor the rail links to. */
const sections = computed(() =>
    props.doc.sections.map((section, i) => ({
        ...section,
        id:
            section.title
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || `section-${i + 1}`,
        label: String(section.number || i + 1).padStart(2, '0'),
    })),
);

// Scroll-spy: the section crossing the top quarter of the viewport is the one in view.
const activeSection = ref(sections.value[0]?.id ?? '');
let spy: IntersectionObserver | undefined;

// The last section can't reach the top quarter, so the end of the page marks it instead.
function trackEnd() {
    const end =
        innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    if (end) activeSection.value = sections.value.at(-1)?.id ?? '';
}

/** Smooth only for in-page jumps, so a month switch still lands at the top at once. */
function jump(id: string) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
        .getElementById(id)
        ?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth' });
    history.replaceState(history.state, '', `#${id}`);
}

onMounted(() => {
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
    addEventListener('scroll', trackEnd, { passive: true });
});

onUnmounted(() => {
    spy?.disconnect();
    removeEventListener('scroll', trackEnd);
});
</script>

<template>
    <article class="brag-doc">
        <header class="brag-head">
            <div class="page-header">
                <div>
                    <h6 class="tabular">
                        {{ doc.period.slice(0, 4) }}
                    </h6>
                    <h1>
                        {{ formatPeriod(doc.period, { month: 'long' }) }}
                    </h1>
                </div>
                <div class="cluster gap-3">
                    <span v-if="isCurrent" class="badge" data-dot>Current</span>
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
            <div v-if="meta && monthStats" class="stats brag-month-stats">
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
                            {{ step.rel === 'prev' ? 'Older' : 'Newer' }}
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
</template>
