<script setup lang="ts">
/**
 * The changes icon: an up arrow and a down arrow with a slash between, drawn at the surrounding text
 * size. `signs` puts a plus and a minus in place of the arrows (above and below .500). `colored` paints
 * them like the changes they stand for (green up, red down), as on the Overview's toggle; otherwise the
 * icon takes the text colour, as in a card header.
 */
defineProps<{ colored?: boolean; signs?: boolean }>()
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
      :d="
        signs ? 'M6.75 4.125v5.25M4.125 6.75h5.25' : 'M6.75 10.125v-6.75M4.125 6 6.75 3.375 9.375 6'
      "
      stroke-width="1.95"
      :stroke="colored ? 'var(--p-green-400)' : undefined"
    />
    <path
      :d="signs ? 'M14.625 17.25h5.25' : 'M17.25 13.875v6.75M14.625 18l2.625 2.625L19.875 18'"
      stroke-width="1.95"
      :stroke="colored ? 'var(--p-red-400)' : undefined"
    />
    <path d="M18.75 4.5 5.25 19.5" stroke-width="1.5" />
  </svg>
</template>
