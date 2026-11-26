<script setup lang="ts">
import ThemeSwitch from '~/components/ae/ThemeSwitch.vue';
import type { YearGroup } from '~/utils/brags';
import BragIdentity from './Identity.vue';

/** Phones only: the sidebar would line up every month in one row, so phones get a header with a
 *  year strip and the open year's months instead. */
const props = defineProps<{
    years: YearGroup[];
    name: string;
    avatar?: string | null;
    isOverview: boolean;
    activeYear?: string;
    currentFile?: string;
}>();

const theme = useThemeMode();
const activeMonths = computed(
    () => props.years.find((y) => y.year === props.activeYear)?.months ?? [],
);
</script>

<template>
    <header class="brag-phone">
        <div class="brag-phone-top">
            <BragIdentity :name="name" :avatar="avatar" :current="isOverview" />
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
                        entry.filename === currentFile ? 'page' : undefined
                    "
                    >{{ formatMonth(entry.period) }}</NuxtLink
                >
            </div>
        </nav>
    </header>
</template>
