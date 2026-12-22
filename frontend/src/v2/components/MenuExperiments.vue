<script setup lang="ts">
/**
 * The menu's "Experiments": switches for things still being tried out, by category. To add one, add it
 * to `CATEGORIES` and to its type in prefs.ts. Rows use the icon of the card they change.
 */
import type { WritableComputedRef } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import { extraViews, phoneLabels, type ExtraView, type LabelledChart } from '@/v2/utils/prefs'
import { labelClass } from '@/v2/utils/ui'
import MenuGroup from './MenuGroup.vue'
import MenuRow from './MenuRow.vue'

interface Experiment {
  title: string
  icon: string
  on: () => boolean
  toggle: () => void
}

const WIN_PROBABILITY = 'pi pi-chart-bar'
const WINS_RACE = 'pi pi-chart-line'

/** Switches that are on while their value is in a stored list. */
function inList<T extends string>(
  list: WritableComputedRef<T[]>,
  items: { value: T; title: string; icon: string }[],
): Experiment[] {
  return items.map(({ value, title, icon }) => ({
    title,
    icon,
    on: () => list.value.includes(value),
    toggle: () =>
      (list.value = list.value.includes(value)
        ? list.value.filter((v) => v !== value)
        : [...list.value, value]),
  }))
}

const CATEGORIES: { title: string; items: Experiment[] }[] = [
  {
    title: 'Line labels on phones',
    items: inList<LabelledChart>(phoneLabels, [
      { value: 'winProbability', title: 'Win Probability', icon: WIN_PROBABILITY },
      { value: 'winsRace', title: 'Wins Race', icon: WINS_RACE },
    ]),
  },
  {
    title: 'Extra charts',
    items: inList<ExtraView>(extraViews, [
      { value: 'winProbabilityArea', title: 'Win Probability: area', icon: WIN_PROBABILITY },
      { value: 'winsRaceLast', title: 'Wins Race: last place', icon: WINS_RACE },
    ]),
  },
]
</script>

<template>
  <MenuGroup label="Experiments" note="(this browser only)">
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
        <ToggleSwitch :model-value="item.on()" class="shrink-0" @update:model-value="item.toggle" />
      </MenuRow>
    </div>
  </MenuGroup>
</template>
