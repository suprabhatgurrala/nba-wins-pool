<script setup lang="ts">
/**
 * v2 game page (`/pools/:slug/games/:gameId`), opened from a game card: the score with both
 * owners, records and the win chance, the line score, team stats and each team's box score, then the
 * arena and officials; NBA.com is linked at the top. Before tip-off it shows the matchup and odds only.
 *
 * The game comes from the shell's live data when it's on today's date, otherwise from that date's
 * games (`?date=`, kept from the Games tab). The box score comes from `/api/games/{id}/boxscore`;
 * before tip-off it only has the injury report, which the page shows instead.
 */
import { cardBase, cardClass, cardPt, fillPt, gameLine, labelClass, linkClass } from '@/v2/utils/ui'
import { shortReason } from '@/v2/utils/injury'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import LiveDot from '@/components/common/LiveDot.vue'
import BackLink from '@/v2/components/BackLink.vue'
import { useTeamColors } from '@/composables/useTeamColors'
import { useTodayGames } from '@/composables/useTodayGames'
import BoxScoreTable from '@/v2/components/BoxScoreTable.vue'
import CardHeader from '@/v2/components/CardHeader.vue'
import LoadingSpinner from '@/v2/components/LoadingSpinner.vue'
import DayGamesList from '@/v2/components/DayGamesList.vue'
import VenueLine from '@/v2/components/VenueLine.vue'
import { useBoxScore } from '@/v2/composables/useBoxScore'
import type { BoxScoreTeamStats } from '@/types/boxScore'
import { gameFacts } from '@/v2/utils/gameFacts'
import {
  hasOdds,
  nickname,
  roundLabel,
  seriesLine,
  sortGames,
  statusChipClass,
  statusLabel,
  winnerSide,
} from '@/v2/utils/gameCards'
import { usePoolContext } from '@/v2/composables/usePoolContext'
import { formatChance as pct, formatRecord } from '@/v2/utils/format'
import { teamLogo } from '@/v2/utils/teamLogo'
import type { TodayGame } from '@/types/leaderboard'

const route = useRoute()
const { slug, season, todayGames, leaderboard, liveLoaded, links } = usePoolContext()
const { roster, team } = leaderboard
const { getColors } = useTeamColors()

const gameId = computed(() => String(route.params.gameId ?? ''))
const wantedDate = computed(() => (typeof route.query.date === 'string' ? route.query.date : null))

const liveGame = computed(
  () => todayGames.games.value?.find((g) => g.game_id === gameId.value) ?? null,
)
/** The date the game was last in the live data, so it stays open once that moves on to the next day. */
const lastLive = ref<{ gameId: string; date: string | null } | null>(null)
watch(
  liveGame,
  (g) => {
    if (g) lastLive.value = { gameId: g.game_id, date: todayGames.gamesDate.value }
  },
  { immediate: true },
)
const gameDate = computed(
  () => wantedDate.value ?? (lastLive.value?.gameId === gameId.value ? lastLive.value.date : null),
)
/** Another date's games, when the game isn't in today's live data. */
const other = useTodayGames()
watch(
  [liveLoaded, liveGame, gameDate],
  ([loaded, live, d]) => {
    if (loaded && !live && d && other.gamesDate.value !== d) {
      // What the Games tab loaded shows while it's refreshed
      other.showLoadedDay(slug.value, season.value, d)
      other.fetchGamesForDate(slug.value, season.value, d)
    }
  },
  { immediate: true },
)
const game = computed(
  () => liveGame.value ?? other.games.value?.find((g) => g.game_id === gameId.value) ?? null,
)
/** The whole day's games, for the side list on desktop, in the Games tab's order. */
const dayGames = computed(() =>
  sortGames((liveGame.value ? todayGames.games.value : other.games.value) ?? []),
)
const gameLink = (g: TodayGame) => links.game(g.game_id, route.query)
const dayLabel = computed(() => {
  const d = liveGame.value ? todayGames.gamesDate.value : gameDate.value
  return d
    ? new Date(`${d}T12:00:00`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : ''
})

const waiting = computed(() => !liveLoaded.value || (!game.value && other.loading.value))

const { box, loading: boxLoading, error: boxError } = useBoxScore(game)
/** The box score once there are stats to show (the pregame one only has rosters). */
const played = computed(() =>
  box.value && box.value.status !== 1 && game.value?.status !== 1 ? box.value : null,
)
/** The game has started and its box score is on the way: the stats' cards show a spinner until then. */
const statsLoading = computed(
  () => !!game.value && game.value.status !== 1 && !box.value && boxLoading.value,
)
/** Before tip-off: who's ruled out, per team, from the NBA's pregame box score. */
const injuryReport = computed(() => {
  const b = box.value
  if (!b || played.value) return null
  const out = (['away', 'home'] as const).map((side) => ({
    side,
    players: b[side].players.filter((p) => p.inactive),
  }))
  return out.some((t) => t.players.length) ? out : null
})

/** Back to the Games tab on the same date and filter. */
const gamesTab = computed(() => {
  const { date, members, season: s } = route.query
  return {
    name: 'v2-pool-games',
    params: { slug: slug.value },
    query: { date, members, season: s },
  }
})

/** Season records from the leaderboard (today's, so a past game shows the current record). */
const records = computed(
  () => new Map((team.value ?? []).map((t) => [t.abbreviation, formatRecord(t.wins, t.losses)])),
)

const colors = computed(() =>
  game.value ? getColors(game.value.away_team_tricode, game.value.home_team_tricode) : null,
)
const sides = computed(() => {
  const g = game.value
  if (!g) return []
  const won = winnerSide(g)
  return (['away', 'home'] as const).map((side) => ({
    side,
    tricode: g[`${side}_team_tricode`],
    name: nickname(g[`${side}_team_name`]),
    logo: teamLogo(g[`${side}_team_logo_url`]),
    owner: g[`${side}_owner`],
    record: records.value.get(g[`${side}_team_tricode`]) ?? null,
    score: g[`${side}_score`],
    lost: !!won && won !== side,
    color: colors.value![side],
    box: box.value?.[side] ?? null,
  }))
})

const live = computed(() => game.value?.status === 2)
const odds = computed(() => !!game.value && hasOdds(game.value))

/** This game's pool line; only on today's date, where it holds. */
const fact = computed(() => {
  const g = liveGame.value
  if (!g) return null
  // A list tells each story on one card only, the first it applies to. This page shows a single game,
  // so it goes first and never loses its line to another game (a pinned one, say).
  const all = [g, ...(todayGames.games.value ?? []).filter((x) => x.game_id !== g.game_id)]
  return gameFacts(all, roster.value ?? [], team.value ?? []).get(g.game_id) ?? null
})

/** The winner's colour, for the full bar at a final. */
const winnerColor = computed(() => {
  const side = game.value && winnerSide(game.value)
  return side ? colors.value![side] : null
})

// Line score: every scheduled period, with dashes for ones not played yet
const periodLabels = computed(() => {
  const b = box.value
  if (!b) return []
  return Array.from({ length: b.period_count }, (_, i) => (i < 4 ? `Q${i + 1}` : `OT${i - 3}`))
})

/**
 * Team stats: away | label | home, the better side in green. Shooting rows lead with the percentage
 * and put made-attempted beside it, each in its own fixed-width slot so the columns line up.
 */
type StatCell = { main: string; detail?: string }
type StatRow = { label: string; away: StatCell; home: StatCell; better: 'away' | 'home' | null }
const pctOf = (m: number, a: number) => (a ? Math.round((m / a) * 100) : 0)
const teamStats = computed<StatRow[]>(() => {
  const b = box.value
  if (!b) return []
  const a = b.away.stats
  const h = b.home.stats
  const shooting = (label: string, m: keyof BoxScoreTeamStats, at: keyof BoxScoreTeamStats) => {
    const ap = pctOf(a[m], a[at])
    const hp = pctOf(h[m], h[at])
    return {
      label,
      away: { main: `${ap}%`, detail: `${a[m]}-${a[at]}` },
      home: { main: `${hp}%`, detail: `${h[m]}-${h[at]}` },
      better: ap === hp ? null : ap > hp ? ('away' as const) : ('home' as const),
    }
  }
  const count = (label: string, k: keyof BoxScoreTeamStats, lowerIsBetter = false) => ({
    label,
    away: { main: String(a[k]) },
    home: { main: String(h[k]) },
    better:
      a[k] === h[k] ? null : a[k] > h[k] !== lowerIsBetter ? ('away' as const) : ('home' as const),
  })
  return [
    shooting('FG', 'fgm', 'fga'),
    shooting('3PT', 'tpm', 'tpa'),
    shooting('FT', 'ftm', 'fta'),
    count('Rebounds', 'reb'),
    count('Assists', 'ast'),
    count('Turnovers', 'tov', true),
    count('Steals', 'stl'),
    count('Blocks', 'blk'),
    count('Bench points', 'bench_points'),
    count('Biggest lead', 'biggest_lead'),
  ]
})

const network = computed(() => game.value?.national_broadcaster_logos?.[0] ?? null)
const round = computed(() => (game.value ? roundLabel(game.value) : ''))
const series = computed(() => (game.value ? seriesLine(game.value) : ''))
</script>

<template>
  <AdaptiveWidth max="72rem" class="flex flex-col gap-4 px-4 pb-8">
    <div class="-mb-1 flex items-center justify-between text-sm">
      <BackLink :to="gamesTab" label="All games" />
      <a
        v-if="game?.game_url"
        :href="game.game_url"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center gap-1 text-xs text-surface-400 hover:text-surface-0"
      >
        <img
          src="https://cdn.nba.com/logos/leagues/logo-nba.svg"
          alt="NBA.com"
          class="h-3.5 w-auto shrink-0"
        /><i class="pi pi-external-link text-[10px]"></i>
      </a>
    </div>

    <div v-if="waiting" class="py-8 text-center text-surface-400">
      <i class="pi pi-spinner pi-spin text-3xl"></i>
    </div>
    <Card v-else-if="!game" :class="cardClass" :pt="cardPt">
      <template #content>
        <div class="p-8 text-center">
          <p class="text-sm font-semibold">Game not found</p>
          <p class="mt-1 text-xs text-surface-400">
            It may be on another day.
            <RouterLink :to="gamesTab" :class="linkClass">Back to games</RouterLink>
          </p>
        </div>
      </template>
    </Card>

    <!-- Desktop: the day's games down the left; phones go back to the Games tab instead -->
    <div
      v-else
      class="flex flex-col gap-4 lg:grid lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:items-start"
    >
      <Card v-if="dayGames.length > 1" :class="[cardClass, 'hidden lg:block']" :pt="cardPt">
        <template #header>
          <CardHeader :title="dayLabel" />
        </template>
        <template #content>
          <DayGamesList class="mt-2" :games="dayGames" :current-id="gameId" :to="gameLink" />
        </template>
      </Card>
      <div class="flex min-w-0 flex-col gap-4 lg:col-start-2">
        <div class="grid gap-4" :class="{ 'lg:grid-cols-[3fr_2fr]': played || statsLoading }">
          <!-- Score, owners, win chance and the line score -->
          <Card :class="[cardBase, gameLine(live)]" :pt="fillPt">
            <template #content>
              <div class="flex h-full flex-col gap-4 px-3 py-4 sm:px-4">
                <div class="flex items-center gap-2 text-xs">
                  <span
                    class="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-semibold tabular-nums"
                    :class="statusChipClass(game)"
                  >
                    <LiveDot v-if="live" :size="6" color="var(--p-green-400)" />
                    {{ statusLabel(game, { zone: true }) }}
                  </span>
                  <!-- The top-right corner: NBA's round (Cup stage, playoff round and game) -->
                  <span v-if="round" class="ml-auto min-w-0 truncate text-right text-surface-400">{{
                    round
                  }}</span>
                </div>

                <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:gap-2">
                  <div
                    v-for="(s, i) in sides"
                    :key="s.side"
                    class="flex min-w-0 flex-col items-center gap-0.5 text-center"
                    :class="[i === 0 ? 'order-1' : 'order-3', { 'opacity-50': s.lost }]"
                  >
                    <img
                      :src="s.logo"
                      :alt="s.tricode"
                      class="mb-0.5 size-12 object-contain sm:size-16"
                    />
                    <p
                      class="line-clamp-2 max-w-full font-extrabold leading-tight break-words"
                      :class="
                        s.name.length > 10 ? 'text-xs sm:text-base' : 'text-[15px] sm:text-lg'
                      "
                      :title="s.name"
                    >
                      {{ s.name }}
                    </p>
                    <p v-if="s.record" class="text-xs tabular-nums text-surface-400">
                      {{ s.record }}
                    </p>
                    <RouterLink
                      v-if="s.owner"
                      :to="links.roster(s.owner)"
                      class="max-w-full truncate text-sm text-surface-400 hover:text-surface-0 hover:underline"
                      >{{ s.owner }}</RouterLink
                    >
                    <span v-else class="text-sm text-surface-500">Undrafted</span>
                  </div>
                  <div
                    class="order-2 flex items-center gap-1 text-2xl font-extrabold tabular-nums sm:gap-2 sm:text-5xl lg:text-4xl"
                  >
                    <template v-if="game.status !== 1">
                      <span :class="{ 'text-surface-500': sides[0]?.lost }">{{
                        sides[0]?.score
                      }}</span>
                      <span class="text-xl text-surface-500 sm:text-2xl">–</span>
                      <span :class="{ 'text-surface-500': sides[1]?.lost }">{{
                        sides[1]?.score
                      }}</span>
                    </template>
                    <span v-else class="text-lg font-semibold text-surface-500">vs</span>
                  </div>
                </div>

                <!-- Win chance with odds; the winner's colour at a final -->
                <div class="flex flex-col gap-1">
                  <div v-if="odds" class="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                    <div
                      class="transition-all duration-500"
                      :style="{ width: pct(game.away_win_pct), background: colors!.away }"
                    ></div>
                    <div class="flex-1" :style="{ background: colors!.home }"></div>
                  </div>
                  <div
                    v-else
                    class="h-2.5 rounded-full"
                    :class="{ 'bg-surface-700': !winnerColor }"
                    :style="winnerColor ? { background: winnerColor } : undefined"
                  ></div>
                  <div
                    v-if="odds"
                    class="flex justify-between text-xs tabular-nums text-surface-400"
                  >
                    <!-- Before tip-off both chances are the headline, so both are bright -->
                    <span :class="{ 'text-sm font-semibold text-surface-0': game.status === 1 }">{{
                      pct(game.away_win_pct)
                    }}</span>
                    <span :class="{ 'text-sm font-semibold text-surface-0': game.status === 1 }">{{
                      pct(game.home_win_pct)
                    }}</span>
                  </div>
                  <!-- The series score leads; the pool fact under it -->
                  <p v-if="series" class="mt-1 text-center text-xs font-semibold text-surface-0">
                    {{ series }}
                  </p>
                  <p v-if="fact" class="mt-1 text-center text-xs text-surface-400">{{ fact }}</p>
                </div>

                <!-- While the quarters load, one spinner stands in for them, centered on the card like the other
                     cards' spinners: fixed columns, the team's and the total's equally wide -->
                <table
                  v-if="played || statsLoading"
                  class="w-full text-sm tabular-nums"
                  :class="{ 'table-fixed': statsLoading }"
                >
                  <thead>
                    <tr :class="labelClass">
                      <th
                        class="py-1 text-left font-semibold"
                        :class="{ 'w-12': statsLoading }"
                      ></th>
                      <th v-if="statsLoading"></th>
                      <template v-else>
                        <th
                          v-for="p in periodLabels"
                          :key="p"
                          class="w-10 py-1 text-right font-semibold"
                        >
                          {{ p }}
                        </th>
                      </template>
                      <th class="w-12 py-1 text-right font-semibold">T</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="(s, row) in sides"
                      :key="s.side"
                      :class="{ 'text-surface-500': s.lost }"
                    >
                      <td class="py-1">
                        <span class="font-bold">{{ s.tricode }}</span>
                      </td>
                      <template v-if="statsLoading">
                        <td v-if="row === 0" rowspan="2" class="leading-none">
                          <LoadingSpinner label="Loading quarter scores" compact />
                        </td>
                      </template>
                      <template v-else>
                        <td
                          v-for="(p, i) in periodLabels"
                          :key="p"
                          class="py-1 text-right text-surface-400"
                        >
                          {{ s.box?.periods[i]?.score ?? '—' }}
                        </td>
                      </template>
                      <td class="py-1 text-right font-bold">{{ s.score }}</td>
                    </tr>
                  </tbody>
                </table>

                <!-- "Arena · City, ST" on the left and the national network on the right, as on the game
                     cards; desktop puts the officials above it, to fill the space under the line score -->
                <div class="mt-auto flex flex-col gap-1 text-xs text-surface-400">
                  <p v-if="box?.officials.length" class="hidden lg:block">
                    Officials: {{ box.officials.join(', ') }}
                  </p>
                  <div class="flex items-center gap-3">
                    <VenueLine :game="game" class="flex-1" />
                    <img v-if="network" :src="network" alt="" class="h-3.5 w-auto shrink-0" />
                  </div>
                </div>
              </div>
            </template>
          </Card>

          <!-- Team stats, side by side -->
          <Card v-if="played || statsLoading" :class="cardClass" :pt="cardPt">
            <template #header>
              <CardHeader icon="pi pi-table" title="Team stats" />
            </template>
            <template #content>
              <LoadingSpinner v-if="!played" label="Loading team stats" />
              <table v-else class="mt-2 w-full text-sm tabular-nums">
                <thead>
                  <tr :class="labelClass">
                    <th class="px-4 py-1 text-left font-semibold">{{ sides[0]?.tricode }}</th>
                    <th></th>
                    <th class="px-4 py-1 text-right font-semibold">{{ sides[1]?.tricode }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="row in teamStats"
                    :key="row.label"
                    class="border-t border-[var(--p-content-border-color)]"
                  >
                    <td class="py-1.5 pl-4 whitespace-nowrap">
                      <span
                        class="inline-block w-12"
                        :class="row.better === 'away' ? 'font-semibold text-green-400' : ''"
                        >{{ row.away.main }}</span
                      ><span v-if="row.away.detail" class="text-xs text-surface-400">{{
                        row.away.detail
                      }}</span>
                    </td>
                    <td class="py-1.5 text-center text-xs text-surface-400">{{ row.label }}</td>
                    <td class="py-1.5 pr-4 text-right whitespace-nowrap">
                      <span v-if="row.home.detail" class="text-xs text-surface-400">{{
                        row.home.detail
                      }}</span
                      ><span
                        class="inline-block w-12"
                        :class="row.better === 'home' ? 'font-semibold text-green-400' : ''"
                        >{{ row.home.main }}</span
                      >
                    </td>
                  </tr>
                </tbody>
              </table>
            </template>
          </Card>
        </div>

        <!-- Before tip-off: the injury report -->
        <Card v-if="injuryReport" :class="cardClass" :pt="cardPt">
          <template #header>
            <CardHeader icon="pi pi-user-minus" title="Not playing" />
          </template>
          <template #content>
            <div class="grid gap-4 px-4 pt-2 pb-3 sm:grid-cols-2">
              <div v-for="t in injuryReport" :key="t.side" class="flex flex-col gap-1">
                <p :class="labelClass">
                  {{ sides.find((s) => s.side === t.side)?.tricode }}
                </p>
                <p v-if="!t.players.length" class="text-sm text-surface-400">Everyone available</p>
                <p v-for="p in t.players" :key="p.id" class="flex gap-2 text-sm">
                  <span>{{ p.short_name }}</span>
                  <span class="truncate text-surface-400">{{
                    shortReason(p.not_playing_reason) ?? 'Inactive'
                  }}</span>
                </p>
              </div>
            </div>
          </template>
        </Card>

        <!-- Started, but the NBA's box score couldn't be loaded -->
        <p v-if="game.status !== 1 && !played && !boxLoading" class="px-1 text-sm text-surface-400">
          {{ boxError ? `Couldn't load the box score (${boxError}).` : 'No box score yet.' }}
        </p>

        <!-- Each team's players -->
        <template v-if="played || statsLoading">
          <Card v-for="s in sides" :key="s.side" :class="cardClass" :pt="cardPt">
            <template #header>
              <CardHeader>
                <template #icon>
                  <img :src="s.logo" alt="" class="size-6 object-contain" />
                </template>
                <template #title>
                  <p class="text-sm font-semibold">{{ s.name }}</p>
                  <span
                    class="ml-1 border-l-2 pl-1.5 text-sm text-surface-400"
                    :style="{ borderColor: s.color }"
                    >{{ s.owner ?? 'Undrafted' }}</span
                  >
                </template>
              </CardHeader>
            </template>
            <template #content>
              <BoxScoreTable
                v-if="s.box"
                class="mt-2"
                :players="s.box.players"
                :team-stats="s.box.stats"
              />
              <LoadingSpinner v-else :label="`Loading ${s.name} box score`" />
            </template>
          </Card>
        </template>

        <!-- Phones: the officials (inside the score card on desktop) -->
        <p v-if="box?.officials.length" class="px-1 text-xs text-surface-400 lg:hidden">
          Officials: {{ box.officials.join(', ') }}
        </p>
      </div>
    </div>
  </AdaptiveWidth>
</template>
