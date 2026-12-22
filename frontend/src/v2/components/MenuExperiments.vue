<script lang="ts">
import { ref } from 'vue'

/** Kept while the menu is closed to look at a change; a reload folds it again. */
const open = ref(false)
</script>

<script setup lang="ts">
/**
 * The menu's "Experiments": switches for things still being tried out, by category, folded under its
 * heading (see `useExperiment` to add one). Rows use the icon of the card they change.
 */
import { nextTick } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import { useExperiment } from '@/v2/composables/useExperiment'
import type { Experiment } from '@/v2/utils/prefs'
import { FLASK } from '@/v2/utils/icons'
import { labelClass } from '@/v2/utils/ui'
import AppIcon from './AppIcon.vue'
import MenuGroup from './MenuGroup.vue'
import MenuRow from './MenuRow.vue'

const WIN_PROBABILITY = 'pi pi-chart-bar'
const WINS_RACE = 'pi pi-chart-line'

const item = (name: Experiment, title: string, icon: string) => ({
  title,
  icon,
  on: useExperiment(name),
})
const CATEGORIES = [
  {
    title: 'Charts',
    items: [
      item('winProbabilityLabels', 'Win Probability labels', WIN_PROBABILITY),
      item('winProbabilityArea', 'Win Probability area', WIN_PROBABILITY),
      item('winsRaceLabels', 'Wins Race labels', WINS_RACE),
      item('winsRaceLast', 'Wins Race last place', WINS_RACE),
    ],
  },
]

const root = ref<HTMLElement>()
async function toggle() {
  open.value = !open.value
  // It is last in the menu, so the switches would open below the edge
  await nextTick()
  if (open.value) root.value?.scrollIntoView({ block: 'end' })
}
</script>

<template>
  <div ref="root" class="flex scroll-mb-5 flex-col gap-2">
    <!-- Reads as the other groups' headings (MenuGroup), but folds -->
    <button
      type="button"
      :class="[labelClass, 'flex items-center gap-1.5 px-1 text-left hover:text-surface-0']"
      :aria-expanded="open"
      @click="toggle"
    >
      <AppIcon :icon="FLASK" class="text-[13px]" />
      <span>
        Experiments
        <span class="font-normal normal-case tracking-normal text-surface-500"
          >(this browser only)</span
        >
      </span>
      <i
        class="pi pi-chevron-down ml-auto text-xs text-surface-500 transition-transform"
        :class="{ 'rotate-180': open }"
      ></i>
    </button>
    <MenuGroup v-if="open">
      <div
        v-for="category in CATEGORIES"
        :key="category.title"
        role="group"
        :aria-label="category.title"
        class="border-t border-[var(--p-content-border-color)] first:border-t-0"
      >
        <p :class="[labelClass, 'px-3 pt-2.5 pb-1']">{{ category.title }}</p>
        <MenuRow
          v-for="item in category.items"
          :key="item.title"
          as="label"
          :icon="item.icon"
          :title="item.title"
          class="border-t-0!"
        >
          <ToggleSwitch
            :model-value="item.on.value"
            class="shrink-0"
            @update:model-value="item.on.value = $event"
          />
        </MenuRow>
      </div>
    </MenuGroup>
  </div>
</template>
