<script setup lang="ts">
import type { DocMeta } from '#shared/types';
import type { YearGroup } from '~/utils/brags';

/** The page at `/`: how much and since when, the newest month in its own words, the run at a glance,
 *  then every year with its months as bars. Needs at least one doc. */
const props = defineProps<{
    docs: DocMeta[];
    years: YearGroup[];
    busiest: number;
    role: string;
    range: string;
}>();

const career = computed(() => {
    const list = props.docs;
    const total = list.reduce((sum, d) => sum + d.itemCount, 0);
    const peak = list.reduce((a, b) => (b.itemCount > a.itemCount ? b : a));
    const bestYear = props.years.reduce((a, b) => (b.total > a.total ? b : a));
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
</script>

<template>
    <div class="brag-overview">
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
                        ><b>{{ formatLong(docs[0].period) }}</b> The latest
                        month</span
                    >
                </figcaption>
            </figure>
            <NuxtLink
                class="btn"
                data-variant="primary"
                data-size="l"
                :to="`/${slug(docs[0].filename)}`"
                >Read {{ formatLong(docs[0].period) }}
                <i class="icon" data-icon="arrow-right" aria-hidden="true"></i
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
                        :style="{ '--share': entry.itemCount / busiest }"
                        :data-peak="entry === career.peak || undefined"
                    ></span>
                </div>
            </article>
            <article class="card brag-bento-peak" data-interactive>
                <div class="stat">
                    <b>{{ career.peak.itemCount }}</b>
                    <span
                        >Items in
                        <NuxtLink :to="`/${slug(career.peak.filename)}`">{{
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
                        {{ plural(career.bestYear.total, 'item') }}</span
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
                            <template v-for="(cell, m) in group.cells" :key="m">
                                <NuxtLink
                                    v-if="cell"
                                    :to="`/${slug(cell.filename)}`"
                                    :style="{
                                        '--share': cell.itemCount / busiest,
                                    }"
                                    :data-peak="cell === group.peak || undefined"
                                    :data-tip="`${formatMonth(cell.period)}: ${cell.itemCount}`"
                                    :aria-label="`${formatLong(cell.period)}, ${plural(cell.itemCount, 'item')}`"
                                    ><i></i
                                    ><span>{{ MONTH_LETTERS[m] }}</span></NuxtLink
                                >
                                <span v-else aria-hidden="true"
                                    ><i></i
                                    ><span>{{ MONTH_LETTERS[m] }}</span></span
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
</template>
