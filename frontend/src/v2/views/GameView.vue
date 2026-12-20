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
import { cardClass, cardPt, fillPt } from '@/v2/utils/ui'
import { shortReason } from '@/v2/utils/injury'
import { computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import LiveDot from '@/components/common/LiveDot.vue'
import { useTeamColors } from '@/composables/useTeamColors'
import { useTodayGames } from '@/composables/useTodayGames'
import BoxScoreTable from '@/v2/components/BoxScoreTable.vue'
import DayGamesList from '@/v2/components/DayGamesList.vue'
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
import { teamLogo } from '@/v2/utils/teamLogo'
import type { TodayGame } from '@/types/leaderboard'

const route = useRoute()
const { slug, season, todayGames, leaderboard, liveLoaded } = usePoolContext()
const { roster, team } = leaderboard
const { getColors } = useTeamColors()

const gameId = computed(() => String(route.params.gameId ?? ''))
const wantedDate = computed(() => (typeof route.query.date === 'string' ? route.query.date : null))

const liveGame = computed(
  () => todayGames.games.value?.find((g) => g.game_id === gameId.value) ?? null,
)
/** Another date's games, when the game isn't in today's live data. */
const other = useTodayGames()
watch(
  [liveLoaded, liveGame, wantedDate],
  ([loaded, live, d]) => {
    if (loaded && !live && d && other.gamesDate.value !== d) {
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
const gameLink = (g: TodayGame) => ({
  name: 'v2-pool-game',
  params: { slug: slug.value, gameId: g.game_id },
  query: route.query,
})
const dayLabel = computed(() => {
  const d = liveGame.value ? todayGames.gamesDate.value : wantedDate.value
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
  () => new Map((team.value ?? []).map((t) => [t.abbreviation, `${t.wins}-${t.losses}`])),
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
const pct = (p: number | null) => (p == null ? '' : `${Math.round(p * 100)}%`)

/** The same pool line the cards show; only on today's date, where it holds. */
const fact = computed(() => {
  if (!liveGame.value) return null
  // In the strip's order, pins included, so the line matches the strip's card
  const all = sortGames(todayGames.games.value ?? [], { pinsOf: slug.value })
  return (
    gameFacts(all, roster.value ?? [], team.value ?? [], () => false, { fallbacks: false }).get(
      gameId.value,
    ) ?? null
  )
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

/** "Spectrum Center · Charlotte, NC", as the game cards spell it. */
const venue = computed(() => {
  const g = game.value
  if (!g) return ''
  const place = [g.arena_city, g.arena_state].filter(Boolean).join(', ')
  return [g.arena_name, place].filter(Boolean).join(' · ')
})
const network = computed(() => game.value?.national_broadcaster_logos?.[0] ?? null)
const round = computed(() => (game.value ? roundLabel(game.value) : ''))
const series = computed(() => (game.value ? seriesLine(game.value) : ''))
</script>

<template>
  <AdaptiveWidth max="72rem" class="flex flex-col gap-4 px-4 pb-8">
    <div class="-mb-1 flex items-center justify-between text-sm">
      <RouterLink :to="gamesTab" class="flex items-center gap-1 text-primary hover:underline">
        <i class="pi pi-chevron-left text-xs"></i>All games
      </RouterLink>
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
            <RouterLink :to="gamesTab" class="text-primary hover:underline"
              >Back to games</RouterLink
            >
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
          <p class="text-sm font-semibold">{{ dayLabel }}</p>
        </template>
        <template #content>
          <DayGamesList class="mt-2" :games="dayGames" :current-id="gameId" :to="gameLink" />
        </template>
      </Card>
      <div class="flex min-w-0 flex-col gap-4 lg:col-start-2">
        <div class="grid gap-4" :class="{ 'lg:grid-cols-[3fr_2fr]': played }">
          <!-- Score, owners, win chance and the line score -->
          <Card :class="cardClass" :pt="fillPt">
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
                      :to="{ name: 'pool-participant-history', params: { slug, name: s.owner } }"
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
                  <!-- The same pool line the game cards show -->
                  <!-- The series score leads; the pool fact under it -->
                  <p v-if="series" class="mt-1 text-center text-xs font-semibold text-surface-0">
                    {{ series }}
                  </p>
                  <p v-if="fact" class="mt-1 text-center text-xs text-surface-400">{{ fact }}</p>
                </div>

                <table v-if="played" class="w-full text-sm tabular-nums">
                  <thead>
                    <tr class="text-[11px] font-semibold uppercase tracking-wide text-surface-400">
                      <th class="py-1 text-left font-semibold"></th>
                      <th
                        v-for="p in periodLabels"
                        :key="p"
                        class="w-10 py-1 text-right font-semibold"
                      >
                        {{ p }}
                      </th>
                      <th class="w-12 py-1 text-right font-semibold">T</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="s in sides" :key="s.side" :class="{ 'text-surface-500': s.lost }">
                      <td class="py-1">
                        <span class="font-bold">{{ s.tricode }}</span>
                      </td>
                      <td
                        v-for="(p, i) in periodLabels"
                        :key="p"
                        class="py-1 text-right text-surface-400"
                      >
                        {{ s.box?.periods[i]?.score ?? '—' }}
                      </td>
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
                  <div v-if="venue || network" class="flex items-center gap-3">
                    <span class="min-w-0 flex-1 truncate">{{ venue }}</span>
                    <img v-if="network" :src="network" alt="" class="h-3.5 w-auto shrink-0" />
                  </div>
                </div>
              </div>
            </template>
          </Card>

          <!-- Team stats, side by side -->
          <Card v-if="played" :class="cardClass" :pt="cardPt">
            <template #header>
              <div class="flex items-center gap-2">
                <i class="pi pi-table text-surface-400"></i>
                <p class="text-sm font-semibold">Team stats</p>
              </div>
            </template>
            <template #content>
              <table class="mt-2 w-full text-sm tabular-nums">
                <thead>
                  <tr class="text-[11px] font-semibold uppercase tracking-wide text-surface-400">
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
                        class="inline-block w-10"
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
                        class="inline-block w-10"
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
            <div class="flex items-center gap-2">
              <i class="pi pi-user-minus text-surface-400"></i>
              <p class="text-sm font-semibold">Not playing</p>
            </div>
          </template>
          <template #content>
            <div class="grid gap-4 px-4 pt-2 pb-3 sm:grid-cols-2">
              <div v-for="t in injuryReport" :key="t.side" class="flex flex-col gap-1">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-surface-400">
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
        <template v-if="played">
          <Card v-for="s in sides" :key="s.side" :class="cardClass" :pt="cardPt">
            <template #header>
              <div class="flex items-center gap-2">
                <img :src="s.logo" alt="" class="size-6 object-contain" />
                <p class="text-sm font-semibold">{{ s.name }}</p>
                <span
                  class="ml-1 border-l-2 pl-1.5 text-sm text-surface-400"
                  :style="{ borderColor: s.color }"
                  >{{ s.owner ?? 'Undrafted' }}</span
                >
              </div>
            </template>
            <template #content>
              <BoxScoreTable
                v-if="s.box"
                class="mt-2"
                :players="s.box.players"
                :team-stats="s.box.stats"
              />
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
