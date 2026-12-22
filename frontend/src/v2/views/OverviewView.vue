<script setup lang="ts">
import { cardClass, cardPt } from '@/v2/utils/ui'
/** v2 Overview: today's games, the leaderboard and the Win Probability chart. */
import type { TodayGame } from '@/types/leaderboard'
import { computed, ref } from 'vue'
import { useNow } from '@vueuse/core'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import TimeAgo from '@/components/common/TimeAgo.vue'
import CardHeader from '@/v2/components/CardHeader.vue'
import ChangesIcon from '@/v2/components/ChangesIcon.vue'
import GamesStrip from '@/v2/components/GamesStrip.vue'
import OverviewLeaderboard from '@/v2/components/OverviewLeaderboard.vue'
import RangePicker from '@/v2/components/RangePicker.vue'
import WinProbabilityCard from '@/v2/components/WinProbabilityCard.vue'
import { usePoolContext, useWinProbability } from '@/v2/composables/usePoolContext'
import { showChanges, switchDesign } from '@/v2/utils/prefs'
import { DEFAULT_CHART_RANGE, winProbabilityDeltas, type Range } from '@/v2/utils/range'

const {
  slug,
  season,
  isCurrentSeason,
  range,
  setQuery,
  liveError,
  liveLoaded,
  leaderboard,
  todayGames,
  links,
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

/** The chart starts on All for a finished season, 30D otherwise. */
const chartRange = computed<Range>(() => (isCurrentSeason.value ? DEFAULT_CHART_RANGE : 'all'))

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

/** A strip card opens its game page. */
const gamePage = (game: TodayGame) => links.game(game.game_id)

const now = useNow({ interval: 10_000 })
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
          <CardHeader icon="pi pi-trophy" title="Leaderboard">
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
                <ChangesIcon colored class="text-[18px]" />
              </button>
            </div>
          </CardHeader>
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

      <!-- Win Probability; the Wins Race is on the Stats tab -->
      <Card v-if="roster?.length && showWinProb" :class="cardClass" :pt="{ body: 'p-0' }">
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
    </template>
  </AdaptiveWidth>
</template>
