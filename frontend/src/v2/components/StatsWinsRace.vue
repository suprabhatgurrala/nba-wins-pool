<script setup lang="ts">
/** Wins Race in the v2 chart style: each roster's wins by day. Undrafted is left out. */
import { computed, ref, watch } from 'vue'
import type { RosterRow } from '@/types/leaderboard'
import { CHART_RANGES, DEFAULT_CHART_RANGE, rangeSpan, type Range } from '@/v2/utils/range'
import { rankedRosters, rosterColors } from '@/v2/utils/insights'
import RangePicker from './RangePicker.vue'
import RosterChips from './RosterChips.vue'
import TimelineChart, { type ChartLine } from './TimelineChart.vue'

const props = defineProps<{
  /** Rows name the roster in `roster`; older payloads used `owner`. */
  data: { data: { date: string; roster?: string; owner?: string; wins: number }[] } | null
  roster: RosterRow[]
  /** The range to start on: All for a finished season. Changing it (a new season) resets the picker. */
  defaultRange?: Range
}>()

const range = ref<Range>(props.defaultRange ?? DEFAULT_CHART_RANGE)
watch(
  () => props.defaultRange,
  (r) => (range.value = r ?? DEFAULT_CHART_RANGE),
)
const highlighted = ref(new Set<string>())

const ranked = computed(() => rankedRosters(props.roster))
const colors = computed(() => rosterColors(ranked.value.map((r) => r.name)))

/** Wins by roster by day. */
const byRoster = computed(() => {
  const names = new Set(ranked.value.map((r) => r.name))
  const out = new Map<string, Map<number, number>>()
  for (const item of props.data?.data ?? []) {
    const name = item.roster ?? item.owner
    if (!name || !names.has(name)) continue
    const day = Date.parse(`${item.date}T12:00:00`)
    if (!out.has(name)) out.set(name, new Map())
    out.get(name)!.set(day, item.wins)
  }
  return out
})

const days = computed(() =>
  [...new Set([...byRoster.value.values()].flatMap((m) => [...m.keys()]))].sort((a, b) => a - b),
)
const lines = computed<ChartLine[]>(() =>
  ranked.value
    .filter((r) => byRoster.value.has(r.name))
    .map((r) => {
      const series = byRoster.value.get(r.name)!
      return {
        name: r.name,
        color: colors.value.get(r.name)!,
        points: days.value.map((d) => {
          const w = series.get(d)
          if (w == null) return [d, null]
          return [d, w]
        }) as [number, number | null][],
      }
    }),
)

const chips = computed(() =>
  ranked.value
    .filter((r) => byRoster.value.has(r.name))
    .map((r) => ({
      name: r.name,
      color: colors.value.get(r.name)!,
      value: `${r.wins} W`,
    })),
)
</script>

<template>
  <div class="flex flex-col">
    <div class="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
      <div class="flex min-w-0 items-center gap-2">
        <i class="pi pi-chart-line text-surface-400"></i>
        <p class="truncate text-sm font-semibold">Wins Race</p>
      </div>
      <div class="flex shrink-0 items-center gap-1.5">
        <RangePicker v-model="range" :options="CHART_RANGES" />
      </div>
    </div>
    <div v-if="lines.length" class="flex flex-col gap-3 px-3 pt-2 pb-4">
      <TimelineChart
        :lines="lines"
        :highlighted="highlighted"
        :span="rangeSpan(range)"
        :format-value="(v) => `${v} W`"
        :format-axis-value="(v) => `${Math.round(v)}`"
      />
      <RosterChips v-model="highlighted" :chips="chips" />
    </div>
    <p v-else class="p-4 text-sm text-surface-400">No data available</p>
  </div>
</template>
