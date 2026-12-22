<script setup lang="ts">
/**
 * One icon: a PrimeIcons class ("pi pi-trophy") or one of our own SVG paths from `v2/utils/icons`,
 * drawn at the surrounding text size. `filled` fills the path too (a pinned pin, the home pool);
 * `stroke` sets the line weight on the 24-unit grid.
 */
withDefaults(defineProps<{ icon: string; filled?: boolean; stroke?: number }>(), {
  filled: false,
  stroke: 2,
})
</script>

<template>
  <i v-if="icon.startsWith('pi ')" :class="icon"></i>
  <svg
    v-else
    viewBox="0 0 24 24"
    class="inline-block size-[1em] shrink-0"
    :fill="filled ? 'currentColor' : 'none'"
    stroke="currentColor"
    :stroke-width="stroke"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="icon" />
  </svg>
</template>
