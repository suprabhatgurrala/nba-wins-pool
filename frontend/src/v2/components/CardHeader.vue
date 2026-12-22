<script setup lang="ts">
/**
 * A card's title row: an icon (a PrimeIcons class or a path from `v2/utils/icons`) and a title on the
 * left, the card's controls (the default slot) on the right. The `icon` and `title` slots stand in for
 * them when a card needs more (a team logo, an owner, a title that shortens on phones). `wrap` lets
 * the controls drop below the title when they don't fit.
 */
import AppIcon from './AppIcon.vue'

defineProps<{ icon?: string; title?: string; wrap?: boolean }>()
</script>

<template>
  <div class="flex items-center justify-between gap-2" :class="{ 'flex-wrap': wrap }">
    <div class="flex min-w-0 items-center gap-2">
      <slot name="icon">
        <AppIcon v-if="icon" :icon="icon" class="text-surface-400" />
      </slot>
      <slot name="title">
        <p class="truncate text-sm font-semibold">{{ title }}</p>
      </slot>
    </div>
    <slot />
  </div>
</template>
