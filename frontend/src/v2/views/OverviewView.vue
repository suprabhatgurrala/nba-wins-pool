<script setup lang="ts">
import { cardClass, cardPt } from '@/v2/utils/ui'
/** v2 Overview: today's games, the leaderboard, and the Wins Race and Win Probability charts. */
import type { TodayGame } from '@/types/leaderboard'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import TimeAgo from '@/components/common/TimeAgo.vue'
import WinsRaceChart from '@/components/pool/WinsRaceChart.vue'
import GamesStrip from '@/v2/components/GamesStrip.vue'
import OverviewLeaderboard from '@/v2/components/OverviewLeaderboard.vue'
import RangePicker from '@/v2/components/RangePicker.vue'
import WinProbabilityCard from '@/v2/components/WinProbabilityCard.vue'
import { usePoolContext, useWinProbability } from '@/v2/composables/usePoolContext'
import { showChanges, switchDesign } from '@/v2/utils/prefs'
import {
  CHART_RANGES,
  DEFAULT_CHART_RANGE,
  WINS_RACE_CHART_RANGE,
  winProbabilityDeltas,
  type Range,
} from '@/v2/utils/range'

const {
  slug,
  season,
  isCurrentSeason,
  range,
  setQuery,
  liveError,
  liveLoaded,
  leaderboard,
  winsRaceData,
  todayGames,
} = usePoolContext()
const winProbability = useWinProbability()

const { roster, team, lastUpdated, simLastUpdated } = leaderboard

/**
 * The leaderboard's +/- button: shows or hides the changes on Sim and Win %. Off at first, then
 * remembered in this browser.
 */
const showDiffs = showChanges
const leaderboardWide = ref(false)
const { history: winProbHistory, loading: winProbLoading, error: winProbError } = winProbability

const selectedRange = computed<Range>({
  get: () => range.value,
  set: (r) => setQuery({ range: r }),
})

/** Wins Race is off the Overview for now; flip this to bring the card back. */
const SHOW_WINS_RACE = false
/** The charts start on All for a finished season, 30D otherwise. */
const chartRange = computed<Range>(() => (isCurrentSeason.value ? DEFAULT_CHART_RANGE : 'all'))
const winsRaceRange = ref<Range>(chartRange.value)
watch(chartRange, (r) => (winsRaceRange.value = r))

/** Seasons from before the simulator have no runs: leave the card out rather than show it empty. */
const showWinProb = computed(
  () =>
    !!winProbError.value ||
    !!winProbHistory.value?.timestamps.length ||
    (winProbLoading.value && !winProbHistory.value),
)

const deltas = computed(() => winProbabilityDeltas(winProbHistory.value, range.value))
const simDeltas = computed(() =>
  winProbabilityDeltas(winProbHistory.value, range.value, 'expected_wins'),
)
const liveTricodes = computed(() => {
  const codes = new Set<string>()
  for (const g of todayGames.games.value ?? []) {
    if (g.status !== 2) continue
    codes.add(g.home_team_tricode)
    codes.add(g.away_team_tricode)
  }
  return codes
})

/** A strip card opens its game page, or the Games tab where there is no game page yet. */
const router = useRouter()
const gamePage = (game: TodayGame) => {
  const query = isCurrentSeason.value ? {} : { season: season.value }
  return router.hasRoute('v2-pool-game')
    ? { name: 'v2-pool-game', params: { slug: slug.value, gameId: game.game_id }, query }
    : { name: 'v2-pool-games', params: { slug: slug.value }, query }
}

const now = ref(new Date())
const tick = setInterval(() => (now.value = new Date()), 10_000)
onUnmounted(() => clearInterval(tick))
</script>

<template>
  <AdaptiveWidth max="72rem" class="flex flex-col gap-4 px-4 pb-8">
    <p v-if="liveError" class="text-sm text-red-500">⚠️ {{ liveError }}</p>

    <div v-else-if="!liveLoaded" class="py-8 text-center text-surface-400">
      <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
      <p class="text-sm">Loading…</p>
    </div>

    <template v-else>
      <!-- Today's games -->
      <GamesStrip
        v-if="todayGames.games.value"
        :games="todayGames.games.value"
        :pool="slug"
        :date="todayGames.gamesDate.value"
        :to="gamePage"
        :roster="roster"
        :teams="team"
      />

      <!-- Leaderboard -->
      <Card :class="cardClass" :pt="cardPt">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2">
              <i class="pi pi-trophy text-surface-400"></i>
              <p class="truncate text-sm font-semibold">Leaderboard</p>
            </div>
            <div v-if="roster?.length" class="flex shrink-0 items-center gap-2">
              <!-- Wide, the range only sets the changes, so it shows only while they're on; narrow,
                   it also picks the record beside the wins, so it stays -->
              <template v-if="showDiffs || !leaderboardWide">
                <span class="hidden text-xs text-surface-400 sm:inline">Changes since</span>
                <RangePicker v-model="selectedRange" />
              </template>
              <button
                type="button"
                class="flex size-[26px] items-center justify-center rounded-lg border border-surface-700 transition-colors"
                :class="
                  showDiffs
                    ? 'bg-primary/20 text-primary'
                    : 'bg-surface-900/50 text-surface-400 hover:text-surface-0'
                "
                :aria-pressed="showDiffs"
                :title="showDiffs ? 'Hide changes' : 'Show changes'"
                aria-label="Show changes"
                @click="showDiffs = !showDiffs"
              >
                <!-- A green up arrow and a red down arrow with a slash between, like the changes -->
                <svg
                  viewBox="0 0 16 16"
                  class="size-[18px]"
                  fill="none"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M4.5 6.75v-4.5M2.75 4 4.5 2.25 6.25 4"
                    stroke-width="1.3"
                    stroke="var(--p-green-400)"
                  />
                  <path
                    d="M11.5 9.25v4.5M9.75 12l1.75 1.75L13.25 12"
                    stroke-width="1.3"
                    stroke="var(--p-red-400)"
                  />
                  <path d="M12.5 3 3.5 13" stroke-width="1" />
                </svg>
              </button>
            </div>
          </div>
        </template>
        <template #content>
          <OverviewLeaderboard
            v-if="roster?.length && team"
            class="mt-2"
            :roster="roster"
            :team="team"
            :range="range"
            :win-probability-deltas="deltas"
            :sim-deltas="simDeltas"
            :hide-diffs="!showDiffs"
            :finished="!isCurrentSeason"
            :live-tricodes="liveTricodes"
            :slug="slug"
            @wide="leaderboardWide = $event"
          />
          <!-- Freshness sits under the table so the header stays one row -->
          <p
            v-if="lastUpdated && roster?.length"
            class="flex flex-wrap gap-x-1 border-t border-[var(--p-content-border-color)] px-4 py-2 text-[11px] text-surface-400"
          >
            <span class="flex gap-1"
              ><span>Updated</span><TimeAgo :date="lastUpdated" :now="now"
            /></span>
            <span v-if="simLastUpdated" class="flex gap-1">
              <span>· Sim run</span><TimeAgo :date="simLastUpdated" :now="now" />
            </span>
          </p>
          <div v-else-if="!roster?.length" class="p-4 text-sm text-surface-400">
            <p>No standings yet: this season hasn't been drafted.</p>
            <button
              type="button"
              class="text-primary hover:underline"
              @click="switchDesign('classic', `/pools/${slug}/season/${season}`)"
            >
              Set up the season in the classic design →
            </button>
          </div>
        </template>
      </Card>

      <!-- Charts: side by side when there's room. Each keeps its own range. -->
      <div
        v-if="roster?.length && (SHOW_WINS_RACE || showWinProb)"
        class="grid gap-4"
        :class="{ 'lg:grid-cols-2': SHOW_WINS_RACE }"
      >
        <!-- Hidden for now; kept until the Overview no longer needs it -->
        <Card v-if="SHOW_WINS_RACE" :class="cardClass" :pt="cardPt">
          <template #header>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <i class="pi pi-chart-line text-surface-400"></i>
                <p class="text-sm font-semibold">Wins Race</p>
              </div>
              <RangePicker v-model="winsRaceRange" :options="CHART_RANGES" />
            </div>
          </template>
          <template #content>
            <div v-if="winsRaceData" class="p-4">
              <WinsRaceChart
                :wins-race-data="winsRaceData"
                :range="WINS_RACE_CHART_RANGE[winsRaceRange]"
              />
            </div>
            <p v-else class="p-4 text-sm text-surface-400">No data available</p>
          </template>
        </Card>

        <Card v-if="showWinProb" :class="cardClass" :pt="{ body: 'p-0' }">
          <template #content>
            <WinProbabilityCard
              :history="winProbHistory"
              :roster="roster"
              :loading="winProbLoading"
              :error="winProbError"
              :default-range="chartRange"
              :finished="!isCurrentSeason"
            />
          </template>
        </Card>
      </div>
    </template>
  </AdaptiveWidth>
</template>
