<script setup lang="ts">
import ThemeSwitch from '~/components/ae/ThemeSwitch.vue';
import type { YearGroup } from '~/utils/brags';
import BragIdentity from './Identity.vue';

/** The index beside every page: who, then one <details> per year with a bar per month, then the
 *  theme switch. Hidden on phones, where BragPhoneHeader stands in. */
defineProps<{
    years: YearGroup[];
    busiest: number;
    range: string;
    name: string;
    avatar?: string | null;
    role: string;
    version?: string;
    isOverview: boolean;
    activeYear?: string;
    currentFile?: string;
}>();

const theme = useThemeMode();
</script>

<template>
    <nav class="sidebar" aria-label="Months">
        <BragIdentity
            :name="name"
            :avatar="avatar"
            :role="role"
            :current="isOverview"
        />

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
                    >{{ group.total }}<span class="sr-only"> items</span></span
                >
            </summary>
            <NuxtLink
                v-for="entry in group.months"
                :key="entry.filename"
                class="brag-month"
                :to="`/${slug(entry.filename)}`"
                :aria-current="
                    entry.filename === currentFile ? 'page' : undefined
                "
            >
                <span
                    >{{ formatMonth(entry.period)
                    }}<span class="sr-only"> {{ group.year }}</span></span
                >
                <span
                    class="brag-bar"
                    aria-hidden="true"
                    :style="{ '--share': entry.itemCount / busiest }"
                ></span>
                <span class="tabular"
                    >{{ entry.itemCount
                    }}<span class="sr-only"> items</span></span
                >
            </NuxtLink>
        </details>

        <footer class="brag-foot">
            <ThemeSwitch v-model="theme" />
            <span v-if="version" class="caption tabular">v{{ version }}</span>
        </footer>
    </nav>
</template>
