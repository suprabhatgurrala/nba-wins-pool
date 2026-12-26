<script setup lang="ts">
/**
 * The Overview leaderboard: rosters with record, recent form, Sim and Win %, each roster expanding
 * to its teams and a profile link. +/- on Sim and Win % follow the range picker and can be hidden.
 * Wide screens show the season record and all four form columns. Narrow screens show season wins
 * with the range's record in small brackets, e.g. 73 [9-5], size the columns to their content, and
 * scroll sideways with the name pinned when the +/- don't fit.
 */
import { linkClass } from '@/v2/utils/ui'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useElementSize, useEventListener } from '@vueuse/core'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Tag from 'primevue/tag'
import BaseScalableTable from '@/components/common/BaseScalableTable.vue'
import ColumnHeader from '@/components/common/ColumnHeader.vue'
import LiveDot from '@/components/common/LiveDot.vue'
import SortHeader from './SortHeader.vue'
import { useSort } from '@/v2/composables/useSort'
import { usePoolContext } from '@/v2/composables/usePoolContext'
import type { RosterRow, TeamRow } from '@/types/leaderboard'
import {
  deltaClass,
  formatDelta,
  formatWinPct,
  teamSimDelta,
  winPctOf,
  type Range,
} from '@/v2/utils/range'
import { teamLogo } from '@/v2/utils/teamLogo'

const props = defineProps<{
  roster: RosterRow[]
  team: TeamRow[]
  range: Range
  /** Win % change over the range in percentage points, by roster name. */
  winProbabilityDeltas: Map<string, number>
  /** Sim change over the range in wins, by roster name, from the Sim history. */
  simDeltas: Map<string, number>
  /** The season is over: Win % is settled, 100% for the winner and 0% for the rest. */
  finished?: boolean
  /** Tricodes of teams playing right now. */
  liveTricodes: Set<string>
  /** Hide every +/- (the leaderboard header's +/- button). */
  hideDiffs?: boolean
}>()

/** Tells the header when the wide layout is on, where the range only matters with changes shown. */
const emit = defineEmits<{ wide: [boolean] }>()
const { links } = usePoolContext()

/** The selected range's record ('' on All). */
function periodRecord(r: Form): string {
  if (props.range === 'all') return ''
  if (props.range === '1d') return `${r.wins_today}-${r.losses_today}`
  if (props.range === '30d') return `${r.wins_last30}-${r.losses_last30}`
  return `${r.wins_last7}-${r.losses_last7}`
}
/** Narrow screens lead with wins and the range's record (plain W-L on All). */
const withRange = computed(() => !wide.value && props.range !== 'all')
const RANGE_TAG: Record<Range, string> = { '1d': '1D', '7d': '7D', '30d': '30D', all: '' }
const recordHead = computed(() => (wide.value ? 'Record' : 'Wins'))
/** Slot widths for the Wins column: the widest wins and range record among the shown rows. */
const widest = (texts: string[]) => `${Math.max(1, ...texts.map((t) => t.length))}ch`
const winsSlot = computed(() =>
  widest(items.value.flatMap((i) => (i.kind === 'link' ? [] : [String(i.row.wins)]))),
)
const parenSlot = computed(() =>
  widest(items.value.flatMap((i) => (i.kind === 'link' ? [] : [`[${periodRecord(i.row)}]`]))),
)
/** The range, small and grey, after the Wins header, e.g. Wins [7D]. */
const recordTag = computed(() => (withRange.value ? `[${RANGE_TAG[props.range]}]` : undefined))

const root = ref<HTMLElement>()
const { width } = useElementSize(root)

/**
 * Keep the sideways scroll across range changes. The columns change width with the range, which
 * clamps or resets the scroll; put back where the user last scrolled to once the new layout has
 * settled. Someone scrolled to the end stays at the end.
 */
const scrollEl = ref<HTMLElement>()
onMounted(() => {
  scrollEl.value =
    root.value?.querySelector<HTMLElement>('.p-datatable-table-container') ?? undefined
})
let wanted = { left: 0, atEnd: false }
let settling = false
useEventListener(scrollEl, 'scroll', () => {
  const el = scrollEl.value
  if (!el || settling) return
  wanted = {
    left: el.scrollLeft,
    atEnd: el.scrollLeft > 0 && el.scrollLeft >= el.scrollWidth - el.clientWidth - 2,
  }
})
watch(
  () => props.range,
  async () => {
    if (!wanted.left) return
    settling = true
    const restore = () => {
      const el = scrollEl.value
      if (el) el.scrollLeft = wanted.atEnd ? el.scrollWidth : wanted.left
    }
    await nextTick()
    restore()
    // Header labels re-fit a frame later and can shift the widths again
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        restore()
        setTimeout(() => (settling = false), 50)
      }),
    )
  },
)
/** Wide enough for Today, Yesterday, Last 7 and Last 30 side by side. */
const wide = computed(() => width.value >= 720)
watch(wide, (w) => emit('wide', w), { immediate: true })

interface Form {
  wins_today: number
  losses_today: number
  wins_last7: number
  losses_last7: number
  wins_last30: number
  losses_last30: number
}
/**
 * Sim change over the range. On All it's the change since the draft, for rosters and teams alike.
 * On shorter ranges a roster's comes from the Sim history and a team's from its own row.
 */
function simDelta(item: Item): number | null {
  if (item.kind === 'link') return null
  const { row } = item
  if (props.range === 'all') {
    if (row.expected_wins == null || row.preseason_projected_wins == null) return null
    return row.expected_wins - row.preseason_projected_wins
  }
  if (item.kind === 'team') return teamSimDelta(item.row, props.range)
  return props.simDeltas.get(row.name) ?? null
}

interface RosterItem {
  kind: 'roster'
  key: string
  row: RosterRow
}
interface TeamItem {
  kind: 'team'
  key: string
  row: TeamRow
  live: boolean
}
interface LinkItem {
  kind: 'link'
  key: string
  name: string
}
type Item = RosterItem | TeamItem | LinkItem

const expanded = ref(new Set<string>())
const allExpanded = computed(
  () => props.roster.length > 0 && props.roster.every((r) => expanded.value.has(r.name)),
)

function toggle(name: string) {
  const next = new Set(expanded.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  expanded.value = next
}
function toggleAll() {
  expanded.value = allExpanded.value ? new Set() : new Set(props.roster.map((r) => r.name))
}

/** Header sorting. Rosters move with their expanded teams; Undrafted (unranked) stays last. */
type SortKey = 'record' | 'l7' | 'l30' | 'win' | 'sim'
const { sort, toggle: toggleSort, dirOf: sortDir, reset: resetSort } = useSort<SortKey>()
// L7 and L30 are wide-only columns: narrowing the table drops a sort on one
watch(wide, (w) => {
  if (!w && (sort.value?.key === 'l7' || sort.value?.key === 'l30')) resetSort()
})

const SORT_VALUE: Record<SortKey, (r: RosterRow) => number> = {
  // Most wins first; fewer losses breaks ties
  record: (r) => r.wins - r.losses / 1000,
  l7: (r) => r.wins_last7 - r.losses_last7 / 1000,
  l30: (r) => r.wins_last30 - r.losses_last30 / 1000,
  win: (r) => winPctOf(r, !!props.finished) ?? -1,
  sim: (r) => r.expected_wins ?? -1,
}

const sortedRoster = computed(() => {
  const s = sort.value
  if (!s) return props.roster
  const value = SORT_VALUE[s.key]
  const sign = s.dir === 'desc' ? -1 : 1
  return [...props.roster].sort((a, b) => {
    if (!a.rank !== !b.rank) return a.rank ? -1 : 1
    return sign * (value(a) - value(b)) || (a.rank ?? 0) - (b.rank ?? 0)
  })
})

const items = computed<Item[]>(() => {
  const out: Item[] = []
  for (const row of sortedRoster.value) {
    out.push({ kind: 'roster', key: `r:${row.name}`, row })
    if (!expanded.value.has(row.name)) continue
    for (const t of props.team.filter((t) => t.name === row.name)) {
      out.push({
        kind: 'team',
        key: `t:${row.name}:${t.abbreviation}`,
        row: t,
        live: props.liveTricodes.has(t.abbreviation),
      })
    }
    // Undrafted (unranked) is no one's roster, so it has no profile
    if (row.rank) out.push({ kind: 'link', key: `l:${row.name}`, name: row.name })
  }
  return out
})

function rowClass(item: Item) {
  if (item.kind === 'roster')
    return ['cursor-pointer', item.row.eliminated ? 'opacity-50' : ''].join(' ')
  if (item.kind === 'team')
    return ['cursor-default', item.row.eliminated ? 'opacity-50' : ''].join(' ')
  return 'cursor-default link-row'
}

function onRowClick(event: { data: Item }) {
  if (event.data.kind === 'roster') toggle(event.data.row.name)
}

function severity(result: string) {
  if (result.startsWith('W')) return 'success'
  if (result.startsWith('L')) return 'danger'
  return 'secondary'
}

/** The form column matching the range, highlighted in the wide layout while changes are shown. */
const highlighted = computed(() =>
  props.hideDiffs ? null : { '1d': 'today', '7d': 'l7', '30d': 'l30', all: null }[props.range],
)
const headClass = (col: string) => (highlighted.value === col ? 'text-primary' : '')

/** Stat columns are centered, headers included, so values sit under their labels. */
const STAT_HEAD = '[&_.p-datatable-column-header-content]:justify-center'
const STAT_BODY = 'text-center'

/** Reserve the diff slot only when the column has diffs to show. */
const showSimDeltas = computed(
  () => !props.hideDiffs && (props.range === 'all' || props.simDeltas.size > 0),
)
const showWinDeltas = computed(() => !props.hideDiffs && props.winProbabilityDeltas.size > 0)

/** Seasons from before the simulator have no Sim or Win %: leave those columns out. */
const hasSim = computed(() => props.roster.some((r) => r.expected_wins != null))
const hasWinPct = computed(
  () => props.finished || props.roster.some((r) => r.win_probability != null),
)
</script>

<template>
  <div ref="root" :class="{ narrow: !wide }">
    <BaseScalableTable density="M">
      <DataTable
        data-scroll-x
        :value="items"
        data-key="key"
        size="small"
        scrollable
        row-hover
        :row-class="rowClass"
        class="text-sm w-full whitespace-nowrap"
        @row-click="onRowClick"
      >
        <Column frozen class="w-max min-w-28" body-class="bg-inherit">
          <template #header>
            <button type="button" class="flex flex-1 items-center gap-2" @click="toggleAll">
              <i
                class="pi pi-angle-right transition-transform duration-200 text-surface-400"
                :class="{ 'rotate-90': allExpanded }"
              />
              <ColumnHeader full="Name" />
            </button>
          </template>
          <template #body="{ data }">
            <div v-if="data.kind === 'roster'" class="flex min-w-0 items-center gap-1">
              <i
                class="pi pi-angle-right transition-transform duration-200 text-surface-400"
                :class="{ 'rotate-90': expanded.has(data.row.name) }"
              />
              <span v-if="data.row.rank" class="shrink-0 font-bold">{{ data.row.rank }}</span>
              <!-- Unranked rows (the Undrafted pseudo-roster) skip the rank slot and get a muted name -->
              <span
                class="min-w-0 truncate"
                :title="data.row.name"
                :class="{ 'text-surface-400': !data.row.rank }"
                >{{ data.row.name }}</span
              >
            </div>
            <!-- Narrow, a slimmer indent leaves room for the draft price -->
            <div
              v-else-if="data.kind === 'team'"
              class="flex min-w-0 items-center gap-1"
              :class="wide ? 'pl-5' : 'pl-3'"
            >
              <img
                :src="teamLogo(data.row.logo_url)"
                :alt="data.row.team"
                class="size-5 shrink-0 object-contain"
              />
              <span :class="{ 'text-green-400': data.live }" :title="data.row.team">{{
                data.row.abbreviation
              }}</span>
              <!-- Right after the tricode. Narrow, the green tricode says it alone: the dot would push
                   the price out of the fixed-width column -->
              <LiveDot
                v-if="data.live && wide"
                class="ml-0.5"
                :size="6"
                color="var(--p-green-400)"
                aria-label="Playing now"
              />
              <!-- Its draft price, small and grey like the record's range bracket -->
              <span
                v-if="data.row.auction_price != null"
                class="text-[0.7em] text-surface-400 tabular-nums"
                title="Draft price"
                >${{ data.row.auction_price }}</span
              >
            </div>
            <RouterLink
              v-else
              :to="links.roster(data.name)"
              class="flex w-max items-center gap-1 pl-2 text-xs"
              :class="linkClass"
              :aria-label="`${data.name}'s profile`"
            >
              Profile <i class="pi pi-arrow-right text-[8px]!"></i>
            </RouterLink>
          </template>
        </Column>

        <Column :header-class="STAT_HEAD" :body-class="STAT_BODY">
          <template #header>
            <SortHeader
              :full="recordHead"
              :short="recordTag ? recordHead : 'W-L'"
              :tag="recordTag"
              :dir="sortDir('record')"
              @toggle="toggleSort('record')"
            />
          </template>
          <template #body="{ data }">
            <span
              v-if="data.kind !== 'link' && withRange"
              class="inline-flex items-center tabular-nums"
            >
              <!-- Fixed-width slots so wins and records line up down the column, teams included -->
              <span class="text-right" :style="{ minWidth: winsSlot }">{{ data.row.wins }}</span
              ><span
                class="range-record text-left text-surface-400"
                :style="{ minWidth: parenSlot }"
                >[{{ periodRecord(data.row) }}]</span
              >
            </span>
            <span v-else-if="data.kind !== 'link'">{{ data.row.wins }}-{{ data.row.losses }}</span>
          </template>
        </Column>

        <!-- Wide: all four form columns -->
        <template v-if="wide">
          <Column :header-class="STAT_HEAD" :body-class="STAT_BODY">
            <template #header><ColumnHeader full="Today" :class="headClass('today')" /></template>
            <template #body="{ data }">
              <Tag
                v-if="data.kind === 'team' && data.row.today_result"
                class="px-1! py-0.5!"
                :value="data.row.today_result"
                :severity="severity(data.row.today_result)"
              />
              <span v-else-if="data.kind === 'roster'">
                {{ data.row.wins_today }}-{{ data.row.losses_today }}
              </span>
            </template>
          </Column>
          <Column :header-class="STAT_HEAD" :body-class="STAT_BODY">
            <template #header><ColumnHeader full="Yesterday" short="Yest." /></template>
            <template #body="{ data }">
              <Tag
                v-if="data.kind === 'team' && data.row.yesterday_result"
                class="px-1! py-0.5!"
                :value="data.row.yesterday_result"
                :severity="severity(data.row.yesterday_result)"
              />
              <span v-else-if="data.kind === 'roster'">
                {{ data.row.wins_yesterday }}-{{ data.row.losses_yesterday }}
              </span>
            </template>
          </Column>
          <Column :header-class="STAT_HEAD" :body-class="STAT_BODY">
            <template #header>
              <SortHeader
                full="Last 7"
                short="L7"
                :class="headClass('l7')"
                :dir="sortDir('l7')"
                @toggle="toggleSort('l7')"
              />
            </template>
            <template #body="{ data }">
              <span v-if="data.kind !== 'link'">
                {{ data.row.wins_last7 }}-{{ data.row.losses_last7 }}
              </span>
            </template>
          </Column>
          <Column :header-class="STAT_HEAD" :body-class="STAT_BODY">
            <template #header>
              <SortHeader
                full="Last 30"
                short="L30"
                :class="headClass('l30')"
                :dir="sortDir('l30')"
                @toggle="toggleSort('l30')"
              />
            </template>
            <template #body="{ data }">
              <span v-if="data.kind !== 'link'">
                {{ data.row.wins_last30 }}-{{ data.row.losses_last30 }}
              </span>
            </template>
          </Column>
        </template>

        <!-- Win % and Sim: number and diff in fixed-width slots so every row lines up -->
        <Column v-if="hasSim" :header-class="STAT_HEAD" :body-class="STAT_BODY">
          <template #header>
            <SortHeader full="Sim" :dir="sortDir('sim')" @toggle="toggleSort('sim')" />
          </template>
          <template #body="{ data }">
            <span
              v-if="data.kind !== 'link' && data.row.expected_wins != null"
              class="inline-flex items-center"
            >
              <span class="min-w-[5ch] text-right">{{ data.row.expected_wins.toFixed(1) }}</span>
              <span
                v-if="showSimDeltas"
                class="diff ml-1 min-w-[5ch] text-left text-[0.7em]"
                :class="simDelta(data) != null ? deltaClass(simDelta(data)!, 1) : ''"
                >{{ simDelta(data) != null ? formatDelta(simDelta(data)!, 1) : '' }}</span
              >
            </span>
          </template>
        </Column>
        <Column v-if="hasWinPct" :header-class="STAT_HEAD" :body-class="STAT_BODY">
          <template #header>
            <SortHeader full="Win %" :dir="sortDir('win')" @toggle="toggleSort('win')" />
          </template>
          <template #body="{ data }">
            <span v-if="data.kind === 'roster' && data.row.rank" class="inline-flex items-center">
              <span class="min-w-[5ch] text-right">{{
                formatWinPct(winPctOf(data.row, !!finished))
              }}</span>
              <span
                v-if="showWinDeltas"
                class="diff ml-1 min-w-[5ch] text-left text-[0.7em]"
                :class="
                  winProbabilityDeltas.has(data.row.name)
                    ? deltaClass(winProbabilityDeltas.get(data.row.name)!, 1)
                    : ''
                "
                >{{
                  winProbabilityDeltas.has(data.row.name)
                    ? formatDelta(winProbabilityDeltas.get(data.row.name)!, 1)
                    : ''
                }}</span
              >
            </span>
          </template>
        </Column>
      </DataTable>
    </BaseScalableTable>
  </div>
</template>

<style scoped>
/*
 * Narrow screens: a name column of fixed width (container units; BaseScalableTable is an
 * @container) and stat columns sized to their content with slim padding, so Wins, Sim and Win %
 * fit a phone; with the +/- shown the table may scroll sideways.
 */
.narrow {
  --name-col: 31cqw;
}
.narrow :deep(.p-datatable-thead > tr > th:not(:first-child)),
.narrow :deep(.p-datatable-tbody > tr > td:not(:first-child)) {
  padding-inline: 0.1rem;
}
.narrow :deep(.p-datatable-thead > tr > th:first-child),
.narrow :deep(.p-datatable-tbody > tr > td:first-child) {
  padding-inline: 0.3rem;
  width: var(--name-col);
  min-width: var(--name-col);
  max-width: var(--name-col);
  overflow: hidden;
}
.narrow :deep(.diff) {
  min-width: 4ch;
  margin-left: 0.15rem;
}
/* Row lines in the grey of every other table's */
:deep(.p-datatable-thead > tr > th),
:deep(.p-datatable-tbody > tr > td) {
  border-color: var(--p-content-border-color);
}
/* Headers: small, uppercase, semibold and grey, so they read as labels */
:deep(.p-datatable-thead > tr > th) {
  font-size: calc(0.75rem * var(--table-scale));
  color: var(--p-surface-400);
}
:deep(.p-datatable-thead > tr > th),
:deep(.p-datatable-thead > tr > th button) {
  /* Buttons reset text-transform, so the sortable headers need it set directly */
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
:deep(.p-datatable-thead > tr > th),
:deep(.p-datatable-thead .p-datatable-column-title) {
  font-weight: 600;
}
/* The range's record: small and centred on the wins, like the +/- */
.range-record {
  font-size: 0.7em;
  margin-left: 0.15rem;
}
/* The roster page link may run into the empty cells beside it */
.narrow :deep(.p-datatable-tbody > tr.link-row > td:first-child) {
  overflow: visible;
}
.scalable-table :deep(.p-tag) {
  font-size: calc(0.75rem * var(--table-scale));
  padding: calc(0.25rem * var(--table-scale)) calc(0.5rem * var(--table-scale));
}
</style>
