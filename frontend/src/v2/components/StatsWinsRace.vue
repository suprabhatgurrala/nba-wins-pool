<script setup lang="ts">
/**
 * Wins Race: each roster's games over .500 by day, or its total wins, plus its wins ahead of last place
 * when that experiment is on. Undrafted is left out.
 */
import { computed, h, ref, type Component } from 'vue'
import type { RosterRow } from '@/types/leaderboard'
import type { WinsRaceMetadata } from '@/types/winsRace'
import { useChartRange, usePoolContext } from '@/v2/composables/usePoolContext'
import { useChartView } from '@/v2/composables/useChartView'
import { useExperiment } from '@/v2/composables/useExperiment'
import { formatRecord } from '@/v2/utils/format'
import { LINE_OVER_FLOOR, LINES } from '@/v2/utils/icons'
import { rankedRosters } from '@/v2/utils/insights'
import { CHART_RANGES, rangeSpan } from '@/v2/utils/range'
import {
  chartDay,
  recordsByRoster,
  winsRacePoints,
  type WinsRaceRow,
  type WinsRaceView,
} from '@/v2/utils/winsRace'
import CardHeader from './CardHeader.vue'
import ChangesIcon from './ChangesIcon.vue'
import RangePicker from './RangePicker.vue'
import RosterChips from './RosterChips.vue'
import SegmentedControl from './SegmentedControl.vue'
import TimelineChart, { type ChartLine } from './TimelineChart.vue'

const props = defineProps<{
  data: { data: WinsRaceRow[]; metadata?: Partial<WinsRaceMetadata> } | null
  roster: RosterRow[]
}>()

const range = useChartRange()
const highlighted = ref(new Set<string>())
const { rosterColor } = usePoolContext()

const lineLabels = useExperiment('winsRaceLabels')
const showLastPlace = useExperiment('winsRaceLastPlaceChart')
/** .500 needs losses by day, which older backends don't send. */
const hasLosses = computed(() => props.data?.data.some((d) => d.losses != null) ?? false)

const PlusMinusIcon = () => h(ChangesIcon, { signs: true })
const VIEWS: { value: WinsRaceView; label: string; icon: string | Component }[] = [
  { value: 'even', label: '.500', icon: PlusMinusIcon },
  { value: 'last', label: 'Last place', icon: LINE_OVER_FLOOR },
  { value: 'total', label: 'Total wins', icon: LINES },
]
const views = computed(() =>
  VIEWS.filter(
    (v) => v.value === 'total' || (v.value === 'even' ? hasLosses.value : showLastPlace.value),
  ),
)
const view = useChartView(views)

const ranked = computed(() => rankedRosters(props.roster))
const records = computed(() =>
  recordsByRoster(props.data?.data ?? [], new Set(ranked.value.map((r) => r.name))),
)
/** The rosters with a line, in rank order. */
const plotted = computed(() => ranked.value.filter((r) => records.value.has(r.name)))

const lines = computed<ChartLine[]>(() => {
  const points = winsRacePoints(records.value, view.value)
  return plotted.value.map((r) => ({
    name: r.name,
    color: rosterColor(r.name),
    points: points.get(r.name)!,
  }))
})
const chips = computed(() =>
  plotted.value.map((r) => ({
    name: r.name,
    color: rosterColor(r.name),
    value: view.value === 'even' ? formatRecord(r.wins, r.losses) : `${r.wins} W`,
  })),
)
const milestones = computed(() =>
  (props.data?.metadata?.milestones ?? []).map((m) => ({
    t: chartDay(m.date),
    label: m.description,
  })),
)

/** A value on the axis or a line's end: total wins as they are, a gap with its sign. */
function formatNumber(v: number) {
  if (view.value === 'total' || v === 0) return `${v}`
  return v > 0 ? `+${v}` : `−${-v}`
}
/** In the tooltip, a gap also gives the record or the wins behind it. */
function formatValue(v: number, name: string, t: number) {
  if (view.value === 'total') return `${v} W`
  const { wins, losses } = records.value.get(name)!.get(t)!
  const from = view.value === 'even' ? formatRecord(wins, losses) : `${wins} W`
  return `${formatNumber(v)} <span style="color:#a1a1aa;font-weight:400">${from}</span>`
}
</script>

<template>
  <div class="flex flex-col">
    <CardHeader icon="pi pi-chart-line" title="Wins Race" wrap class="px-4 pt-3">
      <div class="flex shrink-0 items-center gap-1.5">
        <SegmentedControl
          v-if="views.length > 1"
          v-model="view"
          :options="views"
          aria-label="Wins Race view"
        />
        <RangePicker v-model="range" :options="CHART_RANGES" />
      </div>
    </CardHeader>
    <div v-if="lines.length" class="flex flex-col gap-3 px-3 pt-2 pb-4">
      <TimelineChart
        :key="view"
        :lines="lines"
        :highlighted="highlighted"
        :span="rangeSpan(range)"
        :format-value="formatValue"
        :format-axis-value="formatNumber"
        :signed="view !== 'total'"
        :zero-line="view === 'even'"
        :end-label="lineLabels ? formatNumber : undefined"
        :milestones="milestones"
      />
      <RosterChips v-model="highlighted" :chips="chips" />
    </div>
    <p v-else class="p-4 text-sm text-surface-400">No data available</p>
  </div>
</template>
