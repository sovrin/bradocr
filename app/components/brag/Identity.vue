<script setup lang="ts">
/** <BragIdentity name="…" :avatar :role current />
 *  The person as the link home: avatar (initials without one) and name. Passing `role` (even empty)
 *  gives the sidebar's two-line form; the phone header leaves it out. */
const props = defineProps<{
    name: string;
    avatar?: string | null;
    role?: string;
    current: boolean;
}>();

const monogram = computed(() =>
    props.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join(''),
);
</script>

<template>
    <NuxtLink
        to="/"
        class="brag-id"
        :aria-current="current ? 'page' : undefined"
    >
        <span class="avatar" aria-hidden="true">
            <img v-if="avatar" :src="avatar" alt="" />
            <template v-else>{{ monogram }}</template>
        </span>
        <div v-if="role !== undefined" class="brag-id-text">
            <strong>{{ name }}</strong>
            <span v-if="role" class="text-s text-muted">{{ role }}</span>
        </div>
        <strong v-else>{{ name }}</strong>
    </NuxtLink>
</template>
