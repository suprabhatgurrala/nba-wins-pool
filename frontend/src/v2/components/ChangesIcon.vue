<script setup lang="ts">
/**
 * The changes icon: an up arrow and a down arrow with a slash between, drawn at the surrounding text
 * size. `colored` paints the arrows like the changes they stand for (green up, red down), as on the
 * Overview's toggle; otherwise it takes the text colour, as a card header icon.
 */
defineProps<{ colored?: boolean }>()
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    class="inline-block size-[1em] shrink-0"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      d="M6.75 10.125v-6.75M4.125 6 6.75 3.375 9.375 6"
      stroke-width="1.95"
      :stroke="colored ? 'var(--p-green-400)' : undefined"
    />
    <path
      d="M17.25 13.875v6.75M14.625 18l2.625 2.625L19.875 18"
      stroke-width="1.95"
      :stroke="colored ? 'var(--p-red-400)' : undefined"
    />
    <path d="M18.75 4.5 5.25 19.5" stroke-width="1.5" />
  </svg>
</template>
