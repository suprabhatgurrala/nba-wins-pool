<script setup lang="ts" generic="T extends string">
/**
 * A compact joined toggle (one choice at a time), as in the redesign's range and view pickers. An
 * option shows its label, or its icon (from `v2/utils/icons`, or an icon component) with the label as
 * its tooltip.
 */
import type { Component } from 'vue'
import AppIcon from './AppIcon.vue'

defineProps<{
  options: { value: T; label: string; icon?: string | Component }[]
  ariaLabel: string
}>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    class="inline-flex shrink-0 overflow-hidden rounded-lg border border-surface-700 bg-surface-900/50 backdrop-blur"
    role="group"
    :aria-label="ariaLabel"
  >
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      :aria-pressed="model === o.value"
      :aria-label="o.icon ? o.label : undefined"
      :title="o.icon ? o.label : undefined"
      class="flex h-6 min-w-7 items-center justify-center px-2 text-[11px] font-semibold transition-colors"
      :class="
        model === o.value
          ? 'bg-primary/20 text-primary'
          : 'text-surface-400 hover:bg-surface-800 hover:text-surface-0'
      "
      @click="model = o.value"
    >
      <AppIcon v-if="typeof o.icon === 'string'" :icon="o.icon" :stroke="1.9" class="text-[15px]" />
      <component :is="o.icon" v-else-if="o.icon" class="text-[15px]" />
      <template v-else>{{ o.label }}</template>
    </button>
  </div>
</template>
