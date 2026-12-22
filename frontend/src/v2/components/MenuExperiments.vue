<script setup lang="ts">
/**
 * The menu's "Experiments": switches for things still being tried out, by category. To add one, add it
 * to `CATEGORIES` and to its type in prefs.ts. Rows use the icon of the card they change.
 */
import { computed, type WritableComputedRef } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import { useLineLabels } from '@/v2/composables/useLineLabels'
import { extraViews, type ExtraView } from '@/v2/utils/prefs'
import { labelClass } from '@/v2/utils/ui'
import MenuGroup from './MenuGroup.vue'
import MenuRow from './MenuRow.vue'

interface Experiment {
  title: string
  icon: string
  on: WritableComputedRef<boolean>
}

const WIN_PROBABILITY = 'pi pi-chart-bar'
const WINS_RACE = 'pi pi-chart-line'

const extraView = (view: ExtraView) =>
  computed<boolean>({
    get: () => extraViews.value.includes(view),
    set: (on) =>
      (extraViews.value = [...extraViews.value.filter((v) => v !== view), ...(on ? [view] : [])]),
  })

const CATEGORIES: { title: string; items: Experiment[] }[] = [
  {
    title: 'Line labels',
    items: [
      { title: 'Win Probability', icon: WIN_PROBABILITY, on: useLineLabels('winProbability') },
      { title: 'Wins Race', icon: WINS_RACE, on: useLineLabels('winsRace') },
    ],
  },
  {
    title: 'Extra charts',
    items: [
      {
        title: 'Win Probability: area',
        icon: WIN_PROBABILITY,
        on: extraView('winProbabilityArea'),
      },
      { title: 'Wins Race: last place', icon: WINS_RACE, on: extraView('winsRaceLast') },
    ],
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
        <ToggleSwitch
          :model-value="item.on.value"
          class="shrink-0"
          @update:model-value="item.on.value = $event"
        />
      </MenuRow>
    </div>
  </MenuGroup>
</template>
