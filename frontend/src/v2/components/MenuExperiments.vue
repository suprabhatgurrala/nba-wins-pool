<script lang="ts">
import { ref } from 'vue'

/** Kept while the menu is closed to look at a change; a reload folds it again. */
const open = ref(false)
</script>

<script setup lang="ts">
/**
 * The menu's "Experiments": switches for things still being tried out, by category, folded under their
 * heading (see `useExperiment` to add one). Rows use the icon of the card they change.
 */
import { useTemplateRef, watch } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import { useExperiment } from '@/v2/composables/useExperiment'
import { FLASK } from '@/v2/utils/icons'
import type { Experiment } from '@/v2/utils/prefs'
import { labelClass } from '@/v2/utils/ui'
import MenuGroup from './MenuGroup.vue'
import MenuRow from './MenuRow.vue'

const WIN_PROBABILITY = 'pi pi-chart-bar'
const WINS_RACE = 'pi pi-chart-line'

const experiment = (name: Experiment, title: string, icon: string) => ({
  name,
  title,
  icon,
  on: useExperiment(name),
})
const CATEGORIES = [
  {
    title: 'Charts',
    items: [
      experiment('winProbabilityLabels', 'Win Probability labels', WIN_PROBABILITY),
      experiment('winProbabilityAreaChart', 'Win Probability area', WIN_PROBABILITY),
      experiment('winsRaceLabels', 'Wins Race labels', WINS_RACE),
      experiment('winsRaceLastPlaceChart', 'Wins Race last place', WINS_RACE),
    ],
  },
]

/** The group is last in the menu, so it would open below the edge: bring it into view. */
const group = useTemplateRef('group')
watch(open, (isOpen) => isOpen && group.value?.$el.scrollIntoView({ block: 'end' }), {
  flush: 'post',
})
</script>

<template>
  <MenuGroup
    ref="group"
    v-model:open="open"
    label="Experiments"
    :icon="FLASK"
    note="(this browser only)"
    class="scroll-mb-5"
  >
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
        :key="item.name"
        as="label"
        :icon="item.icon"
        :title="item.title"
        class="border-t-0!"
      >
        <ToggleSwitch v-model="item.on.value" class="shrink-0" />
      </MenuRow>
    </div>
  </MenuGroup>
</template>
