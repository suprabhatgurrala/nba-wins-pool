<script setup lang="ts">
/** A spinner in place of a card's content while it loads; `compact` adds no height, for part of a card. */
defineProps<{ label: string; compact?: boolean }>()
</script>

<template>
  <div
    class="text-center text-surface-400"
    :class="{ 'py-10': !compact }"
    role="status"
    :aria-label="label"
  >
    <i class="pi pi-spinner pi-spin text-2xl" aria-hidden="true"></i>
  </div>
</template>
