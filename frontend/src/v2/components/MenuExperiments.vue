<script lang="ts">
import { ref } from 'vue'

/** Kept while the menu is closed to look at a change; a reload folds it again. */
const open = ref(false)
</script>

<script setup lang="ts">
/**
 * The menu's "Experiments": switches for things still being tried out, by category, folded under
 * its heading. To add one, add it
 * to `CATEGORIES` and to its type in prefs.ts. Rows use the icon of the card they change.
 */
import { computed, nextTick, type WritableComputedRef } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import { useLineLabels } from '@/v2/composables/useLineLabels'
import { extraViews, type ExtraView } from '@/v2/utils/prefs'
import { FLASK } from '@/v2/utils/icons'
import { labelClass } from '@/v2/utils/ui'
import AppIcon from './AppIcon.vue'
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
    title: 'Charts',
    items: [
      {
        title: 'Win Probability labels',
        icon: WIN_PROBABILITY,
        on: useLineLabels('winProbability'),
      },
      {
        title: 'Win Probability area',
        icon: WIN_PROBABILITY,
        on: extraView('winProbabilityArea'),
      },
      { title: 'Wins Race labels', icon: WINS_RACE, on: useLineLabels('winsRace') },
      { title: 'Wins Race last place', icon: WINS_RACE, on: extraView('winsRaceLast') },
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
