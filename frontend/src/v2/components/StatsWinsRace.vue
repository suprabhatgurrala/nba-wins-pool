<script setup lang="ts">
/**
 * Wins Race: how far each roster is from the pool average or from the leader, day by day, or its
 * total wins. Undrafted is left out.
 */
import { computed, ref } from 'vue'
import type { RosterRow } from '@/types/leaderboard'
import { CHART_RANGES, rangeSpan } from '@/v2/utils/range'
import { rankedRosters } from '@/v2/utils/insights'
import { useChartRange, usePoolContext } from '@/v2/composables/usePoolContext'
import CardHeader from './CardHeader.vue'
import RangePicker from './RangePicker.vue'
import RosterChips from './RosterChips.vue'
import SegmentedControl from './SegmentedControl.vue'
import TimelineChart, { type ChartLine } from './TimelineChart.vue'

const props = defineProps<{
  /** Rows name the roster in `roster`; older payloads used `owner`. */
  data: {
    data: { date: string; roster?: string; owner?: string; wins: number }[]
    metadata?: { milestones?: { date: string; description: string }[] }
  } | null
  roster: RosterRow[]
}>()

const range = useChartRange()
const highlighted = ref(new Set<string>())

const ranked = computed(() => rankedRosters(props.roster))
const { rosterColor } = usePoolContext()

type View = 'average' | 'leader' | 'total'
const VIEWS: { value: View; label: string }[] = [
  { value: 'average', label: 'Avg' },
  { value: 'leader', label: 'Leader' },
  { value: 'total', label: 'Total' },
]
const view = ref<View>('average')
const CAPTIONS: Record<View, string> = {
  average: 'Wins above or below the pool average',
  leader: 'Wins behind the leader',
  total: 'Total wins',
}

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
/** What each day's wins are measured from. */
const baseline = computed(() => {
  const out = new Map<number, number>()
  for (const d of days.value) {
    const wins = [...byRoster.value.values()].flatMap((m) => m.get(d) ?? [])
    if (view.value === 'average') out.set(d, wins.reduce((a, b) => a + b, 0) / wins.length)
    else if (view.value === 'leader') out.set(d, Math.max(...wins))
    else out.set(d, 0)
  }
  return out
})
const milestones = computed(() =>
  (props.data?.metadata?.milestones ?? []).map((m) => ({
    t: Date.parse(`${m.date}T12:00:00`),
    label: m.description,
  })),
)

const lines = computed<ChartLine[]>(() =>
  ranked.value
    .filter((r) => byRoster.value.has(r.name))
    .map((r) => {
      const series = byRoster.value.get(r.name)!
      return {
        name: r.name,
        color: rosterColor(r.name),
        points: days.value.map((d) => {
          const w = series.get(d)
          if (w == null) return [d, null]
          return [d, w - baseline.value.get(d)!]
        }) as [number, number | null][],
      }
    }),
)

function formatGap(v: number) {
  const n = view.value === 'average' ? Math.abs(v).toFixed(1) : `${Math.abs(v)}`
  if (Number(n) === 0) return '0'
  return v > 0 ? `+${n}` : `−${n}`
}
/** The tooltip gives the gap and the total it comes from. */
function formatValue(v: number, name: string, t: number) {
  if (view.value === 'total') return `${v} W`
  return `${formatGap(v)} <span style="color:#a1a1aa;font-weight:400">${byRoster.value.get(name)?.get(t) ?? '—'} W</span>`
}

const chips = computed(() =>
  ranked.value
    .filter((r) => byRoster.value.has(r.name))
    .map((r) => ({
      name: r.name,
      color: rosterColor(r.name),
      value: `${r.wins} W`,
    })),
)
</script>

<template>
  <div class="flex flex-col">
    <CardHeader icon="pi pi-chart-line" title="Wins Race" wrap class="px-4 pt-3">
      <div class="flex shrink-0 items-center gap-1.5">
        <SegmentedControl v-model="view" :options="VIEWS" aria-label="Wins Race view" />
        <RangePicker v-model="range" :options="CHART_RANGES" />
      </div>
    </CardHeader>
    <div v-if="lines.length" class="flex flex-col gap-3 px-3 pt-2 pb-4">
      <p class="px-1 text-xs text-surface-400">{{ CAPTIONS[view] }}</p>
      <TimelineChart
        :key="view"
        :lines="lines"
        :highlighted="highlighted"
        :span="rangeSpan(range)"
        :format-value="formatValue"
        :format-axis-value="
          (v) => (view === 'total' ? `${v}` : v > 0 ? `+${v}` : `${v}`.replace('-', '−'))
        "
        :signed="view !== 'total'"
        :end-label="view === 'total' ? (v) => `${v}` : formatGap"
        :milestones="milestones"
      />
      <RosterChips v-model="highlighted" :chips="chips" />
    </div>
    <p v-else class="p-4 text-sm text-surface-400">No data available</p>
  </div>
</template>
