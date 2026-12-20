<script setup lang="ts">
/**
 * v2 Stats: headline cards, then Win Probability and the Wins Race, then the insight cards (team
 * movers, hot and cold teams). Everything comes from data the pool already loads.
 */
import { cardClass, cardPt, NEUTRAL_COLOR, tileClass } from '@/v2/utils/ui'
import { computed, ref, watch } from 'vue'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import type { TeamRow } from '@/types/leaderboard'
import RangePicker from '@/v2/components/RangePicker.vue'
import AppIcon from '@/v2/components/AppIcon.vue'
import StatsWinProbability from '@/v2/components/StatsWinProbability.vue'
import StatsWinsRace from '@/v2/components/StatsWinsRace.vue'
import {
  ARROWS_UP_DOWN,
  headlines,
  hotAndCold,
  projectionMoves,
  rankedRosters,
  rosterColors,
  seasonHeadlines,
  TRENDING,
  type FormDays,
} from '@/v2/utils/insights'
import {
  CHART_RANGES,
  DEFAULT_CHART_RANGE,
  RANGES,
  deltaClass,
  formatDelta,
  winProbabilityDeltas,
  type Range,
} from '@/v2/utils/range'
import { teamLogo } from '@/v2/utils/teamLogo'
import { usePoolContext, useWinProbability } from '@/v2/composables/usePoolContext'

const { liveError, liveLoaded, leaderboard, winsRaceData, isCurrentSeason } = usePoolContext()
const winProbability = useWinProbability()
const { roster, team } = leaderboard
const { history, loading: winProbLoading, error: winProbError } = winProbability

/** Seasons from before the simulator have no runs: leave the card out rather than show it empty,
 * unless the season is over and the pie can show the result. */
const showWinProb = computed(
  () =>
    // A finished season always has its settled pie
    !isCurrentSeason.value ||
    !!winProbError.value ||
    !!history.value?.timestamps.length ||
    (winProbLoading.value && !history.value),
)

const rosterRows = computed(() => roster.value ?? [])
const teamRows = computed(() => team.value ?? [])
const colors = computed(() => rosterColors(rankedRosters(rosterRows.value).map((r) => r.name)))
const colorOf = (name: string | null) => (name && colors.value.get(name)) || NEUTRAL_COLOR

/** Live headlines while the season runs; once it's over, how it finished. */
const chips = computed(() =>
  isCurrentSeason.value
    ? headlines(rosterRows.value, teamRows.value, winProbabilityDeltas(history.value, '7d'))
    : seasonHeadlines(rosterRows.value, teamRows.value, winsRaceData.value?.data ?? []),
)

// Team movers: against the preseason projection, over 7D / 30D or the season
// A finished season starts every range on All (Trending has none, so it keeps 7D)
const chartRange = computed<Range>(() => (isCurrentSeason.value ? DEFAULT_CHART_RANGE : 'all'))
const teamRange = ref<Range>(chartRange.value)
watch(chartRange, (r) => (teamRange.value = r))
const TEAM_RANGES = CHART_RANGES
const teamWindow = computed(() =>
  teamRange.value === 'all' ? ('season' as const) : teamRange.value === '30d' ? 30 : 7,
)
const teamMovesFor = (window: 'season' | FormDays) =>
  projectionMoves(teamRows.value, rosterRows.value, { window })
const teamMoves = computed(() => teamMovesFor(teamWindow.value))
const hasTeamMoves = computed(() =>
  (['season', 7, 30] as const).some((w) => {
    const m = teamMovesFor(w)
    return m.up.length + m.down.length > 0
  }),
)

// Hot and cold: L7 or L30
const formRange = ref<Range>('7d')
const FORM_RANGES = RANGES.filter((r) => r.value === '7d' || r.value === '30d')
const formFor = (days: FormDays) => hotAndCold(teamRows.value, rosterRows.value, { days })
const form = computed(() => formFor(formRange.value === '30d' ? 30 : 7))
const hasForm = computed(() =>
  ([7, 30] as const).some((d) => formFor(d).hot.length + formFor(d).cold.length > 0),
)

const record = (w: number, l: number) => `${w}-${l}`
const teamKey = (t: TeamRow) => t.abbreviation

const sectionLabel =
  'px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-surface-400'
/** One row of an insight list: the same type everywhere, nothing bold. */
const rowClass =
  'flex items-center gap-2 border-t border-[var(--p-content-border-color)] px-4 py-2 text-sm first:border-t-0'
/** Card header icons: one size and tone everywhere. */
const iconClass = 'text-surface-400'
/** A change after its value: same width in every row so the values line up. */
const deltaCell = 'inline-block w-14 text-right'
</script>

<template>
  <AdaptiveWidth max="72rem" class="flex flex-col gap-4 px-4 pb-8">
    <p v-if="liveError" class="text-sm text-red-500">⚠️ {{ liveError }}</p>
    <div v-else-if="!liveLoaded" class="py-8 text-center text-surface-400">
      <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
      <p class="text-sm">Loading…</p>
    </div>
    <p
      v-else-if="!rankedRosters(rosterRows).length"
      class="py-8 text-center text-sm text-surface-400"
    >
      No stats yet: this season hasn't been drafted.
    </p>

    <template v-else>
      <!-- Headline cards, all one size: a sideways scroller on phones, one row on wide screens -->
      <div
        v-if="chips.length"
        class="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:overflow-visible md:px-0"
        :style="{ gridTemplateColumns: `repeat(${chips.length}, minmax(0, 1fr))` }"
      >
        <div
          v-for="h in chips"
          :key="h.key"
          class="flex w-36 shrink-0 snap-start flex-col gap-0.5 px-3 py-2.5 md:w-auto md:min-w-0"
          :class="tileClass"
        >
          <span
            class="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold whitespace-nowrap text-surface-400"
          >
            <AppIcon :icon="h.icon" class="text-[11px]" />
            {{ h.label }}
          </span>
          <span class="flex items-baseline gap-1 whitespace-nowrap">
            <!-- A thin colored arrow, not a bold glyph in the number -->
            <i
              v-if="h.arrow"
              class="pi self-center text-sm"
              :class="
                h.arrow === 'up' ? 'pi-arrow-up text-green-400' : 'pi-arrow-down text-red-400'
              "
              aria-hidden="true"
            ></i>
            <span class="text-2xl font-bold tabular-nums">{{ h.value }}</span>
            <span v-if="h.unit" class="text-xs text-surface-400">{{ h.unit }}</span>
          </span>
          <span class="flex min-w-0 items-center gap-1.5 text-xs text-surface-400">
            <template v-if="h.team">
              <span>{{ h.team }}</span>
              <span
                class="h-3 w-[3px] shrink-0 rounded-full"
                :style="{ background: colorOf(h.roster) }"
              ></span>
            </template>
            <span class="truncate">{{ h.who }}</span>
          </span>
        </div>
      </div>

      <!-- Wide screens: the charts on the left (70%), the insight cards beside them (30%) -->
      <div
        class="grid items-start gap-4"
        :class="{ 'lg:grid-cols-[7fr_3fr]': hasTeamMoves || hasForm }"
      >
        <div class="flex min-w-0 flex-col gap-4">
          <Card v-if="showWinProb" :class="cardClass" :pt="{ body: 'p-0' }">
            <template #content>
              <StatsWinProbability
                :history="history"
                :roster="rosterRows"
                :loading="winProbLoading"
                :error="winProbError"
                :default-range="chartRange"
                :finished="!isCurrentSeason"
              />
            </template>
          </Card>
          <Card :class="cardClass" :pt="{ body: 'p-0' }">
            <template #content>
              <StatsWinsRace
                :data="winsRaceData"
                :roster="rosterRows"
                :default-range="chartRange"
              />
            </template>
          </Card>
        </div>

        <!-- Insight cards; each is left out when it has nothing to show for any range -->
        <div
          v-if="hasTeamMoves || hasForm"
          class="grid min-w-0 gap-4 md:grid-cols-2 lg:grid-cols-1"
        >
          <!-- Team movers: against the preseason projection -->
          <Card v-if="hasTeamMoves" :class="cardClass" :pt="cardPt">
            <template #header>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <AppIcon :icon="ARROWS_UP_DOWN" :class="iconClass" />
                  <p class="text-sm font-semibold">Team movers</p>
                </div>
                <RangePicker v-model="teamRange" :options="TEAM_RANGES" />
              </div>
            </template>
            <template #content>
              <div class="pb-2">
                <template
                  v-for="[label, list] in [
                    ['Beating projection', teamMoves.up],
                    ['Falling short', teamMoves.down],
                  ] as const"
                  :key="label"
                >
                  <p v-if="list.length" :class="sectionLabel">{{ label }}</p>
                  <ul>
                    <li v-for="r in list" :key="teamKey(r.team)" :class="rowClass">
                      <img :src="teamLogo(r.team.logo_url)" alt="" class="size-5 shrink-0" />
                      <span>{{ r.team.abbreviation }}</span>
                      <span
                        class="h-3 w-[3px] shrink-0 rounded-full"
                        :style="{ background: colorOf(r.team.name) }"
                      ></span>
                      <span class="min-w-0 flex-1 truncate text-surface-400">{{
                        r.team.name
                      }}</span>
                      <span class="text-surface-400 tabular-nums">{{
                        r.wins != null
                          ? record(r.wins, r.losses ?? 0)
                          : `${Math.round(r.team.expected_wins ?? 0)} W`
                      }}</span>
                      <span class="tabular-nums" :class="[deltaCell, deltaClass(r.delta, 1)]"
                        >{{ formatDelta(r.delta, 1)
                        }}<span v-if="formatDelta(r.delta, 1) !== '—'" class="ml-0.5 text-xs"
                          >W</span
                        ></span
                      >
                    </li>
                  </ul>
                </template>
                <p
                  v-if="!teamMoves.up.length && !teamMoves.down.length"
                  class="px-4 pt-3 text-sm text-surface-400"
                >
                  No moves over the range
                </p>
              </div>
            </template>
          </Card>

          <!-- Trending: the best and worst records over the range (stands in for Streaks: see insights.ts) -->
          <Card v-if="hasForm" :class="cardClass" :pt="cardPt">
            <template #header>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <AppIcon :icon="TRENDING" :class="iconClass" />
                  <p class="text-sm font-semibold">Trending</p>
                </div>
                <RangePicker v-model="formRange" :options="FORM_RANGES" />
              </div>
            </template>
            <template #content>
              <div class="pb-2">
                <template
                  v-for="[label, list, good] in [
                    ['Trending up', form.hot, true],
                    ['Trending down', form.cold, false],
                  ] as const"
                  :key="label"
                >
                  <!-- The first list's label also heads the record column -->
                  <p v-if="list.length" :class="[sectionLabel, 'flex justify-between gap-2']">
                    <span>{{ label }}</span>
                    <span v-if="list === (form.hot.length ? form.hot : form.cold)">Record</span>
                  </p>
                  <ul>
                    <li v-for="r in list" :key="teamKey(r.team)" :class="rowClass">
                      <img :src="teamLogo(r.team.logo_url)" alt="" class="size-5 shrink-0" />
                      <span>{{ r.team.abbreviation }}</span>
                      <span
                        class="h-3 w-[3px] shrink-0 rounded-full"
                        :style="{ background: colorOf(r.team.name) }"
                      ></span>
                      <span class="min-w-0 flex-1 truncate text-surface-400">{{
                        r.team.name
                      }}</span>
                      <span
                        class="tabular-nums"
                        :class="good ? 'text-green-400' : 'text-red-400'"
                        >{{ record(r.wins, r.losses) }}</span
                      >
                    </li>
                  </ul>
                </template>
                <p
                  v-if="!form.hot.length && !form.cold.length"
                  class="px-4 pt-3 text-sm text-surface-400"
                >
                  No teams over the range
                </p>
              </div>
            </template>
          </Card>
        </div>
      </div>
    </template>
  </AdaptiveWidth>
</template>
