<script lang="ts">
import { ref } from 'vue'

/** What's expanded, kept while the menu is closed to look at the result. */
const open = ref(new Set<string>())
</script>

<script setup lang="ts">
/**
 * The menu's "Dev tools": settings for trying things out, folded away under one row. Each group folds
 * too and lists its items as rows with a switch; to add an item, add it to `GROUPS` and to its type in
 * prefs.ts.
 */
import { nextTick, type WritableComputedRef } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'
import { extraViews, phoneLabels, type ExtraView, type LabelledChart } from '@/v2/utils/prefs'
import MenuGroup from './MenuGroup.vue'
import MenuRow from './MenuRow.vue'

interface Group {
  title: string
  icon: string
  items: { title: string; on: () => boolean; toggle: () => void }[]
}

/** Items that are on while their value is in a stored list. */
function listItems<T extends string>(list: WritableComputedRef<T[]>, items: [T, string][]) {
  return items.map(([value, title]) => ({
    title,
    on: () => list.value.includes(value),
    toggle: () =>
      (list.value = list.value.includes(value)
        ? list.value.filter((v) => v !== value)
        : [...list.value, value]),
  }))
}

const GROUPS: Group[] = [
  {
    title: 'Line labels on phones',
    icon: 'pi pi-tag',
    items: listItems<LabelledChart>(phoneLabels, [
      ['winProbability', 'Win Probability'],
      ['winsRace', 'Wins Race'],
    ]),
  },
  {
    title: 'Extra charts',
    icon: 'pi pi-chart-line',
    items: listItems<ExtraView>(extraViews, [
      ['winProbabilityArea', 'Win Probability: area'],
      ['winsRaceLast', 'Wins Race: last place'],
    ]),
  },
]
const countOn = (group: Group) => group.items.filter((i) => i.on()).length

const end = ref<HTMLElement>()
async function toggleOpen(title: string) {
  const next = new Set(open.value)
  if (!next.delete(title)) next.add(title)
  open.value = next
  // It is the last thing in the menu, so what unfolds would land below the edge
  await nextTick()
  if (next.has(title)) end.value?.scrollIntoView({ block: 'nearest' })
}
</script>

<template>
  <div>
    <MenuGroup>
      <MenuRow
        icon="pi pi-wrench"
        title="Dev tools"
        sub="Try things out in this browser"
        :aria-expanded="open.has('Dev tools')"
        @click="toggleOpen('Dev tools')"
      >
        <i
          class="pi pi-chevron-down text-xs text-surface-500 transition-transform"
          :class="{ 'rotate-180': open.has('Dev tools') }"
        ></i>
      </MenuRow>
      <template v-if="open.has('Dev tools')">
        <template v-for="group in GROUPS" :key="group.title">
          <MenuRow
            :icon="group.icon"
            :title="group.title"
            :aria-expanded="open.has(group.title)"
            @click="toggleOpen(group.title)"
          >
            <span v-if="countOn(group)" class="shrink-0 text-xs text-surface-400"
              >{{ countOn(group) }} on</span
            >
            <i
              class="pi pi-chevron-down text-xs text-surface-500 transition-transform"
              :class="{ 'rotate-180': open.has(group.title) }"
            ></i>
          </MenuRow>
          <template v-if="open.has(group.title)">
            <MenuRow v-for="item in group.items" :key="item.title" as="label" :title="item.title">
              <ToggleSwitch
                :model-value="item.on()"
                class="shrink-0"
                @update:model-value="item.toggle"
              />
            </MenuRow>
          </template>
        </template>
      </template>
    </MenuGroup>
    <div ref="end"></div>
  </div>
</template>
