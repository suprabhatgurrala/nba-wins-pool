<script setup lang="ts">
/**
 * Win Probability over time, with its own range (no 1D: a day of hourly runs reads poorly).
 * Roster chips sit below the plot; tap one to highlight it. A line only: the leaderboard already
 * has current Win % and its change, so this card shows how the race moved.
 */
import { computed, ref, watch } from 'vue'
import type { RosterRow } from '@/types/leaderboard'
import type { WinProbabilityHistory } from '@/types/winProbabilityHistory'
import {
  CHART_RANGES,
  DEFAULT_CHART_RANGE,
  formatWinPct,
  rangeSpan,
  type Range,
  currentWinProbabilities,
} from '@/v2/utils/range'
import { usePoolContext } from '@/v2/composables/usePoolContext'
import CardHeader from './CardHeader.vue'
import RangePicker from './RangePicker.vue'
import RosterChips from './RosterChips.vue'
import TimelineChart, { type ChartLine } from './TimelineChart.vue'

const props = defineProps<{
  history: WinProbabilityHistory | null
  roster: RosterRow[]
  loading: boolean
  error: string | null
  /** The season is over: the winner has 100%, everyone else 0%. */
  finished?: boolean
  /** The range to start on: All for a finished season. Changing it (a new season) resets the picker. */
  defaultRange?: Range
}>()

const range = ref<Range>(props.defaultRange ?? DEFAULT_CHART_RANGE)
watch(
  () => props.defaultRange,
  (r) => (range.value = r ?? DEFAULT_CHART_RANGE),
)
const highlighted = ref(new Set<string>())

const { rosterColor } = usePoolContext()

const current = computed(() => currentWinProbabilities(props.roster, props.history, props.finished))

/** Highest current Win % first, for the chips. */
const lines = computed<ChartLine[]>(() => {
  const h = props.history
  if (!h) return []
  return h.rosters
    .map((r) => ({
      name: r.name,
      color: rosterColor(r.name),
      points: h.timestamps.map((t, i) => [t, h.series[r.id]?.[i] ?? null]) as [
        number,
        number | null,
      ][],
    }))
    .sort((a, b) => (current.value.get(b.name) ?? 0) - (current.value.get(a.name) ?? 0))
})

const chips = computed(() =>
  lines.value.map((l) => {
    const p = current.value.get(l.name) ?? 0
    return {
      name: l.name,
      color: l.color,
      value: formatWinPct(p),
    }
  }),
)
</script>

<template>
  <div class="flex flex-col">
    <CardHeader icon="pi pi-chart-bar" title="Win Probability" class="px-4 pt-3">
      <div class="flex shrink-0 items-center gap-1.5">
        <RangePicker v-model="range" :options="CHART_RANGES" />
      </div>
    </CardHeader>

    <p v-if="error" class="p-4 text-sm text-red-500">⚠️ {{ error }}</p>
    <div v-else-if="loading" class="py-8 text-center text-surface-400">
      <i class="pi pi-spinner pi-spin text-3xl"></i>
    </div>
    <div v-else-if="history?.timestamps.length" class="flex flex-col gap-3 px-3 pt-2 pb-4">
      <TimelineChart
        :lines="lines"
        :highlighted="highlighted"
        :span="rangeSpan(range)"
        :format-value="(v) => `${v.toFixed(1)}%`"
        :format-axis-value="(v) => `${Math.round(v)}%`"
        :y-step="10"
        hourly
      />
      <RosterChips v-model="highlighted" :chips="chips" />
    </div>
    <p v-else class="p-4 text-sm text-surface-400">No simulation runs yet</p>
  </div>
</template>
