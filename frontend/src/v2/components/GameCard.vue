<script setup lang="ts">
/**
 * One game on the Games tab, linked as a whole to its game page: status chip and an arrow; each team with
 * its owner and their record today, a win-probability bar and the score; then pool context, the NBA's
 * label, arena and network.
 */
import { tileArrow, tileLinkHover } from '@/v2/utils/ui'
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import LiveDot from '@/components/common/LiveDot.vue'
import LiveScore from '@/v2/components/LiveScore.vue'
import RollingText from '@/v2/components/RollingText.vue'
import VenueLine from '@/v2/components/VenueLine.vue'
import { useTeamColors } from '@/composables/useTeamColors'
import type { TodayGame } from '@/types/leaderboard'
import {
  hasOdds,
  nickname,
  roundLabel,
  seriesLine,
  statusChipClass,
  statusLabel,
  winnerSide,
} from '@/v2/utils/gameCards'
import { formatChance as pct } from '@/v2/utils/format'
import { teamLogo } from '@/v2/utils/teamLogo'
import { usePoolContext } from '@/v2/composables/usePoolContext'

const props = defineProps<{
  game: TodayGame
  /** A line of pool context (see gameFacts), if one applies. */
  fact?: string | null
  /** The game's page (box score). */
  to: RouteLocationRaw
}>()

const { getColors } = useTeamColors()
const { links } = usePoolContext()

const live = computed(() => props.game.status === 2)
const odds = computed(() => hasOdds(props.game))
const matchup = computed(() => `${props.game.away_team_tricode} at ${props.game.home_team_tricode}`)

const sides = computed(() => {
  const g = props.game
  const colors = getColors(g.away_team_tricode, g.home_team_tricode)
  const won = winnerSide(g)
  return (['away', 'home'] as const).map((side) => {
    const pct = g[`${side}_win_pct`]
    const otherPct = g[`${side === 'away' ? 'home' : 'away'}_win_pct`]
    const w = g[`${side}_owner_today_wins`]
    const l = g[`${side}_owner_today_losses`]
    return {
      side,
      name: nickname(g[`${side}_team_name`]),
      tricode: g[`${side}_team_tricode`],
      logo: teamLogo(g[`${side}_team_logo_url`]),
      seed: g[`${side}_seed`],
      owner: g[`${side}_owner`],
      today: w != null && l != null ? `${w}-${l} today` : null,
      score: g[`${side}_score`],
      lost: !!won && won !== side,
      pct,
      /** The favourite's bar is lit in its colour; the other is dimmed. */
      favourite: pct != null && otherPct != null && pct >= otherPct,
      color: colors[side],
    }
  })
})

const round = computed(() => roundLabel(props.game))
const series = computed(() => seriesLine(props.game))
const network = computed(() => props.game.national_broadcaster_logos?.[0] ?? null)
</script>

<template>
  <article
    class="group relative flex flex-col gap-2 px-4 py-3 hover:bg-surface-800/50 sm:rounded-xl sm:border-2 sm:bg-[var(--p-card-background)] sm:px-3 sm:hover:bg-[var(--p-card-background)]"
    :class="[
      tileLinkHover,
      live ? 'sm:border-green-500/50' : 'sm:border-[var(--p-content-border-color)]',
    ]"
    :aria-label="matchup"
  >
    <!-- The whole card opens the game page; the owner links sit above this link -->
    <RouterLink
      :to="to"
      class="absolute inset-0 sm:rounded-xl"
      :aria-label="`${matchup}, open game`"
    />
    <header class="flex items-center gap-2 text-xs">
      <span
        class="flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold tabular-nums"
        :class="statusChipClass(game)"
      >
        <LiveDot v-if="live" :size="6" color="var(--p-green-400)" />
        <RollingText :text="statusLabel(game, { zone: true })" />
      </span>
      <!-- The whole card is the link; the arrow just says so -->
      <i
        class="pi pi-chevron-right ml-auto text-xs text-surface-500"
        :class="tileArrow"
        aria-hidden="true"
      ></i>
    </header>

    <div
      v-for="team in sides"
      :key="team.side"
      class="flex items-center gap-2.5"
      :class="{ 'pointer-events-none opacity-50': team.lost }"
    >
      <img
        :src="team.logo"
        :alt="team.tricode"
        width="32"
        height="32"
        class="size-8 shrink-0 object-contain"
      />
      <div class="flex min-w-0 flex-1 flex-col leading-tight">
        <p class="truncate text-sm font-bold">
          <span v-if="team.seed" class="mr-1 text-xs font-normal text-surface-400">{{
            team.seed
          }}</span
          >{{ team.name }}
        </p>
        <p class="truncate text-xs text-surface-400">
          <RouterLink
            v-if="team.owner"
            :to="links.roster(team.owner)"
            class="pointer-events-auto relative hover:text-surface-0 hover:underline"
            >{{ team.owner }}</RouterLink
          ><span v-else>—</span>
          <span v-if="team.owner && team.today"> · {{ team.today }}</span>
        </p>
      </div>
      <div v-if="odds && team.pct != null" class="flex shrink-0 items-center gap-2">
        <div class="h-1.5 w-16 overflow-hidden rounded-full bg-surface-700 sm:w-20">
          <div
            class="h-full rounded-full transition-all duration-500"
            :class="{ 'pointer-events-none opacity-40': !team.favourite && game.status !== 1 }"
            :style="{ width: pct(team.pct), background: team.color }"
          ></div>
        </div>
        <!-- Before tip-off the chance is the headline number, about the size of a score -->
        <span
          class="text-right tabular-nums"
          :class="[
            game.status === 1
              ? 'w-12 text-lg font-bold text-surface-0'
              : 'w-9 text-xs font-semibold text-surface-0',
          ]"
          >{{ pct(team.pct) }}</span
        >
      </div>
      <LiveScore
        v-if="game.status !== 1 && team.score != null"
        :score="team.score"
        class="w-10 shrink-0 text-right text-xl font-bold"
      />
    </div>

    <footer class="mt-auto flex flex-col gap-0.5 text-xs">
      <p v-if="fact" class="truncate text-surface-0">{{ fact }}</p>
      <!-- NBA's round on the left, the series on the right, as the classic page had it -->
      <div
        v-if="round || series"
        class="flex items-baseline justify-between gap-2 text-surface-400"
      >
        <p class="min-w-0 truncate">{{ round }}</p>
        <p v-if="series" class="shrink-0">{{ series }}</p>
      </div>
      <div class="flex items-center gap-2 text-surface-400">
        <VenueLine :game="game" class="flex-1" />
        <img v-if="network" :src="network" alt="" class="h-3 w-auto shrink-0" />
      </div>
    </footer>
  </article>
</template>
