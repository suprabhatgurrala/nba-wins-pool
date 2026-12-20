<script setup lang="ts">
/**
 * Roster chips under a chart: color tick, name and current value. Tap to highlight; tap again to
 * clear. On wide screens as many share a row as fit.
 */
defineProps<{
  chips: { name: string; color: string; value: string }[]
}>()
const highlighted = defineModel<Set<string>>({ required: true })

function toggle(name: string) {
  const next = new Set(highlighted.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  highlighted.value = next
}
</script>

<template>
  <div
    class="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]"
  >
    <button
      v-for="c in chips"
      :key="c.name"
      type="button"
      :aria-pressed="highlighted.has(c.name)"
      class="flex min-w-0 items-center gap-2 rounded-md border px-2 py-1 text-xs transition-colors"
      :class="
        highlighted.has(c.name)
          ? 'border-[color:var(--chip)] bg-[color-mix(in_srgb,var(--chip)_14%,transparent)] font-semibold text-surface-0'
          : highlighted.size
            ? 'border-surface-700 bg-surface-900/50 text-surface-500 hover:text-surface-0'
            : 'border-surface-700 bg-surface-900/50 text-surface-0 hover:border-surface-500'
      "
      :style="{ '--chip': c.color }"
      @click="toggle(c.name)"
    >
      <span
        class="h-3 w-[3px] shrink-0 rounded-full"
        :style="{ background: highlighted.size && !highlighted.has(c.name) ? '#52525b' : c.color }"
      ></span>
      <span class="min-w-0 flex-1 truncate text-left">{{ c.name }}</span>
      <span class="tabular-nums">{{ c.value }}</span>
    </button>
  </div>
</template>
