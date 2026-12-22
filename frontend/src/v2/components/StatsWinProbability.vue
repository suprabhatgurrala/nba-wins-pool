<script setup lang="ts">
/**
 * Win Probability for the Stats tab: a pie (now, with the change over the range) and lines (over the
 * range), plus a stacked area when it is on in the menu's experiments. Roster chips beside the pie and under the plots highlight a roster
 * across all three. It opens on the pie, and the card takes the height of the view shown.
 */
import { computed, ref } from 'vue'
import type { RosterRow } from '@/types/leaderboard'
import type { WinProbabilityHistory } from '@/types/winProbabilityHistory'
import {
  CHART_RANGES,
  deltaClass,
  formatDelta,
  formatWinPct,
  rangeSpan,
  winProbabilityDeltas,
  currentWinProbabilities,
} from '@/v2/utils/range'
import { rankedRosters } from '@/v2/utils/insights'
import { useChartRange, usePoolContext } from '@/v2/composables/usePoolContext'
import { AREA, LINES, PIE } from '@/v2/utils/icons'
import { extraViews } from '@/v2/utils/prefs'
import { useLineLabels } from '@/v2/composables/useLineLabels'
import CardHeader from './CardHeader.vue'
import RangePicker from './RangePicker.vue'
import RosterChips from './RosterChips.vue'
import SegmentedControl from './SegmentedControl.vue'
import TimelineChart, { type ChartLine } from './TimelineChart.vue'

const props = defineProps<{
  history: WinProbabilityHistory | null
  roster: RosterRow[]
  loading: boolean
  error: string | null
  /** The season is over: the winner has 100%, everyone else 0%. */
  finished?: boolean
}>()

type View = 'pie' | 'area' | 'lines'
const VIEWS: { value: View; label: string; icon: string }[] = [
  { value: 'pie', label: 'Pie', icon: PIE },
  { value: 'area', label: 'Area', icon: AREA },
  { value: 'lines', label: 'Lines', icon: LINES },
]
const views = computed(() =>
  VIEWS.filter((v) => v.value !== 'area' || extraViews.value.includes('winProbabilityArea')),
)
const picked = ref<View>('pie')
/** Turning the area off while on it goes back to the pie. */
const view = computed<View>({
  get: () => (views.value.some((v) => v.value === picked.value) ? picked.value : 'pie'),
  set: (v) => (picked.value = v),
})
const range = useChartRange()
const highlighted = ref(new Set<string>())
const lineLabels = useLineLabels('winProbability')

const { rosterColor: colorOf } = usePoolContext()

const current = computed(() => currentWinProbabilities(props.roster, props.history, props.finished))
/** Without simulation runs only the pie has anything to show: no plot views, no range. */
const hasSeries = computed(() => !!props.history?.timestamps.length)
const shownView = computed<View>(() => (hasSeries.value ? view.value : 'pie'))
const deltas = computed(() => winProbabilityDeltas(props.history, range.value))

/** Every roster now, highest Win % first, with its change over the range. */
const standings = computed(() =>
  rankedRosters(props.roster)
    .map((r) => ({
      name: r.name,
      pct: current.value.get(r.name) ?? 0,
      eliminated: props.finished ? false : !!r.eliminated,
      delta: deltas.value.get(r.name) ?? null,
    }))
    .sort((a, b) => b.pct - a.pct),
)

/**
 * The pie: one slice per roster still alive, favorite first from 12 o'clock, with a 2px gap between
 * slices. Roster chips beside it highlight slices, as in the other views; tapping a slice does too.
 * The middle names the hovered or highlighted roster, else the favorite.
 */
const PIE_R = 40
const PIE_C = 2 * Math.PI * PIE_R
const PIE_GAP = 1.2
const hovered = ref<string | null>(null)
const slices = computed(() => {
  const alive = standings.value.filter((b) => b.pct > 0)
  const total = alive.reduce((a, b) => a + b.pct, 0) || 1
  let start = 0
  return alive.map((b) => {
    const len = (b.pct / total) * PIE_C
    const slice = {
      ...b,
      // A lone slice (a settled season) is a full ring, with no gap to close
      dash: `${Math.max(0, len - (alive.length > 1 ? PIE_GAP : 0))} ${PIE_C}`,
      offset: -start,
    }
    start += len
    return slice
  })
})
/**
 * The middle names the hovered slice, else the highest highlighted roster, else the favorite.
 * Slices run highest first, so the first highlighted one is the highest.
 */
const pieFocus = computed(
  () =>
    slices.value.find((s) => s.name === hovered.value) ??
    slices.value.find((s) => highlighted.value.has(s.name)) ??
    slices.value[0] ??
    null,
)
const dimmed = (name: string) =>
  hovered.value
    ? hovered.value !== name
    : highlighted.value.size > 0 && !highlighted.value.has(name)
const pieChips = computed(() =>
  standings.value.map((b) => ({
    name: b.name,
    color: colorOf(b.name),
    value: formatWinPct(b.pct, b.eliminated),
    delta: b.delta,
  })),
)
/**
 * Hover is for a mouse only. A tap also sends pointer enter but no leave until the next tap
 * elsewhere, which left the slice looking selected after a second tap had cleared it.
 */
function onSliceEnter(e: PointerEvent, name: string) {
  if (e.pointerType === 'mouse') hovered.value = name
}
function clearHighlight() {
  hovered.value = null
  if (highlighted.value.size) highlighted.value = new Set()
}

function toggleSlice(name: string) {
  const next = new Set(highlighted.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  highlighted.value = next
}

/** The stacked view puts the favorite at the bottom; the lines view draws them all the same. */
const lines = computed<ChartLine[]>(() => {
  const h = props.history
  if (!h) return []
  return h.rosters
    .map((r) => ({
      name: r.name,
      color: colorOf(r.name),
      points: h.timestamps.map((t, i) => [t, h.series[r.id]?.[i] ?? null]) as [
        number,
        number | null,
      ][],
    }))
    .sort((a, b) => (current.value.get(b.name) ?? 0) - (current.value.get(a.name) ?? 0))
})

const chips = computed(() =>
  lines.value.map((l) => ({
    name: l.name,
    color: l.color,
    value: formatWinPct(current.value.get(l.name) ?? 0),
  })),
)
</script>

<template>
  <div class="flex h-full flex-col">
    <!-- One line: phones shorten the title so both controls fit beside it -->
    <CardHeader icon="pi pi-chart-bar" class="px-4 pt-3">
      <template #title>
        <p class="truncate text-sm font-semibold">
          <span class="sm:hidden">Win %</span><span class="hidden sm:inline">Win Probability</span>
        </p>
      </template>
      <div class="flex shrink-0 items-center gap-1.5">
        <template v-if="hasSeries">
          <SegmentedControl v-model="view" :options="views" aria-label="Chart view" />
          <RangePicker v-model="range" :options="CHART_RANGES" />
        </template>
      </div>
    </CardHeader>

    <p v-if="error" class="p-4 text-sm text-red-500">⚠️ {{ error }}</p>
    <div v-else-if="loading && !history && !finished" class="py-8 text-center text-surface-400">
      <i class="pi pi-spinner pi-spin text-3xl"></i>
    </div>

    <!-- Pie: now, with the change over the range in the legend -->
    <!-- A tap off the slices and chips clears the selection -->
    <div
      v-else-if="shownView === 'pie'"
      class="flex flex-1 flex-col items-center justify-center gap-5 px-4 pt-3 pb-4 sm:flex-row sm:gap-8"
      @click.self="clearHighlight"
    >
      <div class="relative size-44 shrink-0 lg:size-52" @click="clearHighlight">
        <svg
          viewBox="0 0 100 100"
          class="size-full -rotate-90"
          role="img"
          aria-label="Win probability by roster"
        >
          <circle
            v-for="s in slices"
            :key="s.name"
            cx="50"
            cy="50"
            :r="PIE_R"
            fill="none"
            stroke-width="16"
            :stroke="colorOf(s.name)"
            :stroke-dasharray="s.dash"
            :stroke-dashoffset="s.offset"
            class="cursor-pointer transition-opacity"
            :class="{ 'opacity-30': dimmed(s.name) }"
            @pointerenter="onSliceEnter($event, s.name)"
            @pointerleave="hovered = null"
            @click.stop="toggleSlice(s.name)"
          >
            <title>{{ s.name }} {{ formatWinPct(s.pct) }}</title>
          </circle>
        </svg>
        <div
          v-if="pieFocus"
          class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        >
          <span class="text-2xl font-bold tabular-nums">{{ formatWinPct(pieFocus.pct) }}</span>
          <!-- Its change over the range, so the middle moves with the range picker -->
          <span v-if="pieFocus.delta != null" class="text-xs tabular-nums">
            <span :class="deltaClass(pieFocus.delta, 1)">{{ formatDelta(pieFocus.delta, 1) }}</span>
          </span>
          <span class="max-w-24 truncate text-xs text-surface-400">{{ pieFocus.name }}</span>
        </div>
      </div>
      <RosterChips
        v-model="highlighted"
        :chips="pieChips"
        stacked
        class="w-full sm:w-60 sm:shrink-0"
      />
    </div>

    <div v-else-if="history?.timestamps.length" class="flex flex-col gap-3 px-3 pt-2 pb-4">
      <TimelineChart
        :key="view"
        :lines="lines"
        :highlighted="highlighted"
        :span="rangeSpan(range)"
        :format-value="(v) => `${v.toFixed(1)}%`"
        :format-axis-value="(v) => `${Math.round(v)}%`"
        :stacked="view === 'area'"
        :y-max="view === 'area' ? 100 : undefined"
        :y-step="view === 'area' ? 25 : 10"
        :end-label="lineLabels && view === 'lines' ? (v) => `${v.toFixed(1)}%` : undefined"
        hourly
      />
      <RosterChips v-model="highlighted" :chips="chips" />
    </div>
    <p v-else class="p-4 text-sm text-surface-400">No simulation runs yet</p>
  </div>
</template>
