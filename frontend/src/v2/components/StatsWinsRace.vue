<script setup lang="ts">
/**
 * Wins Race: how far each roster is from .500, day by day, or its total wins, plus how far it is from
 * last place when it is on in the menu's experiments. Undrafted is left out.
 */
import { computed, h, ref, type Component } from 'vue'
import type { RosterRow } from '@/types/leaderboard'
import { CHART_RANGES, rangeSpan } from '@/v2/utils/range'
import { rankedRosters } from '@/v2/utils/insights'
import { useChartRange, usePoolContext } from '@/v2/composables/usePoolContext'
import { LINE_OVER_FLOOR, LINES } from '@/v2/utils/icons'
import { extraViews } from '@/v2/utils/prefs'
import { useLineLabels } from '@/v2/composables/useLineLabels'
import CardHeader from './CardHeader.vue'
import ChangesIcon from './ChangesIcon.vue'
import RangePicker from './RangePicker.vue'
import RosterChips from './RosterChips.vue'
import SegmentedControl from './SegmentedControl.vue'
import TimelineChart, { type ChartLine } from './TimelineChart.vue'

const props = defineProps<{
  /** Rows name the roster in `roster`; older payloads used `owner`. */
  data: {
    data: { date: string; roster?: string; owner?: string; wins: number; losses?: number }[]
    metadata?: { milestones?: { date: string; description: string }[] }
  } | null
  roster: RosterRow[]
}>()

const range = useChartRange()
const highlighted = ref(new Set<string>())
const lineLabels = useLineLabels('winsRace')

const ranked = computed(() => rankedRosters(props.roster))
const { rosterColor } = usePoolContext()

type View = 'even' | 'last' | 'total'
const PlusMinusIcon = () => h(ChangesIcon, { signs: true })
/** .500 needs losses by day, which older backends don't send. */
const hasLosses = computed(() => props.data?.data.some((d) => d.losses != null) ?? false)
const views = computed<{ value: View; label: string; icon: string | Component }[]>(() => [
  ...(hasLosses.value ? [{ value: 'even' as const, label: '.500', icon: PlusMinusIcon }] : []),
  ...(extraViews.value.includes('winsRaceLast')
    ? [{ value: 'last' as const, label: 'Last place', icon: LINE_OVER_FLOOR }]
    : []),
  { value: 'total', label: 'Total wins', icon: LINES },
])
const picked = ref<View>('even')
const view = computed<View>({
  get: () =>
    views.value.some((v) => v.value === picked.value) ? picked.value : views.value[0]!.value,
  set: (v) => (picked.value = v),
})

/** Wins and losses by roster by day. */
const byRoster = computed(() => {
  const names = new Set(ranked.value.map((r) => r.name))
  const out = new Map<string, Map<number, { wins: number; losses: number }>>()
  for (const item of props.data?.data ?? []) {
    const name = item.roster ?? item.owner
    if (!name || !names.has(name)) continue
    const day = Date.parse(`${item.date}T12:00:00`)
    if (!out.has(name)) out.set(name, new Map())
    out.get(name)!.set(day, { wins: item.wins, losses: item.losses ?? 0 })
  }
  return out
})

const days = computed(() =>
  [...new Set([...byRoster.value.values()].flatMap((m) => [...m.keys()]))].sort((a, b) => a - b),
)
/** The fewest wins on each day: what Last measures from. */
const lastPlace = computed(
  () =>
    new Map(
      days.value.map((d) => [
        d,
        Math.min(...[...byRoster.value.values()].flatMap((m) => m.get(d)?.wins ?? [])),
      ]),
    ),
)
/** What a roster's wins are measured from on a day: its own losses, last place, or nothing. */
function baseline(day: number, losses: number) {
  if (view.value === 'even') return losses
  return view.value === 'last' ? lastPlace.value.get(day)! : 0
}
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
          return [d, w.wins - baseline(d, w.losses)]
        }) as [number, number | null][],
      }
    }),
)

function formatGap(v: number) {
  if (v === 0) return '0'
  return v > 0 ? `+${v}` : `−${-v}`
}
/** The tooltip gives the gap and the wins (or the record) it comes from. */
function formatValue(v: number, name: string, t: number) {
  if (view.value === 'total') return `${v} W`
  const day = byRoster.value.get(name)?.get(t)
  const from = !day ? '—' : view.value === 'even' ? `${day.wins}-${day.losses}` : `${day.wins} W`
  return `${formatGap(v)} <span style="color:#a1a1aa;font-weight:400">${from}</span>`
}

const chips = computed(() =>
  ranked.value
    .filter((r) => byRoster.value.has(r.name))
    .map((r) => ({
      name: r.name,
      color: rosterColor(r.name),
      value: view.value === 'even' ? `${r.wins}-${r.losses}` : `${r.wins} W`,
    })),
)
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
        :format-axis-value="
          (v) => (view === 'total' ? `${v}` : v > 0 ? `+${v}` : `${v}`.replace('-', '−'))
        "
        :signed="view !== 'total'"
        :zero-line="view === 'even'"
        :end-label="!lineLabels ? undefined : view === 'total' ? (v) => `${v}` : formatGap"
        :milestones="milestones"
      />
      <RosterChips v-model="highlighted" :chips="chips" />
    </div>
    <p v-else class="p-4 text-sm text-surface-400">No data available</p>
  </div>
</template>
