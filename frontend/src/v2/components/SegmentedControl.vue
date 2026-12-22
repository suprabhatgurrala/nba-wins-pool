<script setup lang="ts" generic="T extends string">
/** A compact joined toggle (one choice at a time), as in the redesign's range and view pickers. */
defineProps<{
  options: { value: T; label: string; icon?: string }[]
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
      <svg
        v-if="o.icon"
        viewBox="0 0 24 24"
        class="size-[15px]"
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path :d="o.icon" />
      </svg>
      <template v-else>{{ o.label }}</template>
    </button>
  </div>
</template>
