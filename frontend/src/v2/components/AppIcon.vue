<script setup lang="ts">
/**
 * One icon: a PrimeIcons class ("pi pi-trophy") or, for shapes PrimeIcons lacks (a flame, arrows
 * meeting), a 24×24 stroked SVG path drawn at the surrounding text size.
 */
defineProps<{ icon: string }>()
</script>

<template>
  <i v-if="icon.startsWith('pi ')" :class="icon"></i>
  <svg
    v-else
    viewBox="0 0 24 24"
    class="inline-block size-[1em] shrink-0"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="icon" />
  </svg>
</template>
