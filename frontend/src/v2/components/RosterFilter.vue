<script setup lang="ts">
/** "Rosters ▾" button: pick which rosters' games to show. None picked means everyone's. */
import { ref } from 'vue'
import Checkbox from 'primevue/checkbox'
import Popover from 'primevue/popover'

defineProps<{ rosters: string[] }>()
const selected = defineModel<string[]>({ required: true })

const popover = ref<InstanceType<typeof Popover>>()

function toggle(name: string) {
  selected.value = selected.value.includes(name)
    ? selected.value.filter((n) => n !== name)
    : [...selected.value, name]
}
</script>

<template>
  <button
    type="button"
    class="flex h-[30px] items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors sm:gap-1.5 sm:px-2.5"
    :class="
      selected.length
        ? 'border-primary/50 bg-primary/10 text-primary'
        : 'border-surface-700 bg-surface-800 text-surface-400 hover:border-surface-500 hover:text-surface-0'
    "
    aria-haspopup="true"
    @click="popover?.toggle($event)"
  >
    Rosters
    <span
      v-if="selected.length"
      class="rounded bg-primary/20 px-1 text-[10px] tabular-nums text-primary"
      >{{ selected.length }}</span
    >
    <!-- On phones the count badge stands in for the arrow, to keep the Games header on one row -->
    <span :class="{ 'hidden sm:inline-flex': selected.length }"
      ><i class="pi pi-chevron-down text-[10px] opacity-60"></i
    ></span>
  </button>
  <Popover ref="popover">
    <div class="flex min-w-44 flex-col gap-1" role="group" aria-label="Rosters">
      <label
        v-for="name in rosters"
        :key="name"
        class="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-surface-800"
      >
        <Checkbox
          :model-value="selected.includes(name)"
          binary
          :input-id="`roster-filter-${name}`"
          @update:model-value="toggle(name)"
        />
        {{ name }}
      </label>
      <button
        v-if="selected.length"
        type="button"
        class="mt-1 border-t border-[var(--p-content-border-color)] pt-2 text-left text-xs text-primary hover:underline"
        @click="selected = []"
      >
        Show everyone
      </button>
    </div>
  </Popover>
</template>
