<script setup lang="ts">
/**
 * v2 roster page, under the Pool tab: a career card with trophies, the season's card with its teams,
 * season history and the teams that won the roster the most. Wide screens keep the rosters list on
 * the left; every screen gets a back link.
 */
import { cardClass, cardPt } from '@/v2/utils/ui'
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import BackLink from '@/v2/components/BackLink.vue'
import TrophyIcon from '@/v2/components/TrophyIcon.vue'
import { nickname } from '@/v2/utils/gameCards'
import { rankedRosters } from '@/v2/utils/insights'
import { ordinal, rosterSeasons, shortSeason, topTeams } from '@/v2/utils/poolArchive'
import { deltaClass, formatDelta, formatWinPct } from '@/v2/utils/range'
import { teamLogo } from '@/v2/utils/teamLogo'
import { usePoolArchive } from '@/v2/composables/usePoolArchive'
import { usePoolContext } from '@/v2/composables/usePoolContext'

const route = useRoute()
const { slug, season, currentSeason, leaderboard } = usePoolContext()
const archive = usePoolArchive(slug)
const { careers, error, loading } = archive

/** A top-three rank as a trophy place. */
const podium = (rank: number | null) => Math.min(3, Math.max(1, rank ?? 3)) as 1 | 2 | 3

const name = computed(() => String(route.params.name ?? ''))
const ranked = computed(() => rankedRosters(leaderboard.roster.value ?? []))

const career = computed(() => careers.value.find((c) => c.name === name.value) ?? null)
const history = computed(() => (archive.data.value ? archive.rosterHistory(name.value) : undefined))
const seasonsPlayed = computed(() => rosterSeasons(history.value))
const firstSeason = computed(
  () => seasonsPlayed.value[seasonsPlayed.value.length - 1]?.season ?? null,
)
const teams = computed(() => topTeams(history.value))

/** Top-three finishes in finished seasons for the trophy shelf: titles first, newest first within a place. */
const shelf = computed(() =>
  seasonsPlayed.value
    .filter((s) => !s.inProgress && s.rank != null && s.rank <= 3)
    .map((s) => ({ season: s.season, place: podium(s.rank) }))
    .sort((a, b) => a.place - b.place || b.season.localeCompare(a.season)),
)

/** This season, from the leaderboard: the roster's row and its teams. */
const row = computed(() => ranked.value.find((r) => r.name === name.value) ?? null)

/**
 * Every roster that has played in the pool, A to Z, for the list on wide screens, with how many
 * seasons it has played and the latest one.
 */
const allRosters = computed(() =>
  [...new Set([...careers.value.map((c) => c.name), ...ranked.value.map((r) => r.name)])]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    .map((n) => {
      const played = rosterSeasons(archive.rosterHistory(n))
      return { name: n, seasons: played.length, last: played[0]?.season ?? null }
    }),
)
const seasonTeams = computed(() =>
  (leaderboard.team.value ?? [])
    .filter((t) => t.name === name.value)
    .sort((a, b) => b.wins - a.wins),
)

const seasonLink = (s: string) => ({
  name: 'v2-pool-overview',
  params: { slug: slug.value },
  query: s === currentSeason ? {} : { season: s },
})
const rosterLink = (n: string) => ({
  name: 'v2-pool-roster',
  params: { slug: slug.value, name: n },
  query: season.value === currentSeason ? {} : { season: season.value },
})
const poolLink = computed(() => ({
  name: 'v2-pool-pool',
  params: { slug: slug.value },
  query: season.value === currentSeason ? {} : { season: season.value },
}))

const record = (w: number, l: number) => `${w}-${l}`
const tile =
  'flex min-w-0 flex-col items-center rounded-lg border border-surface-700 bg-surface-900/50 px-2 py-1.5'
const tileLabel = 'text-[11px] font-semibold text-surface-400'
</script>

<template>
  <AdaptiveWidth max="72rem" class="flex flex-col gap-4 px-4 pb-8">
    <div class="-mb-1 text-sm"><BackLink :to="poolLink" label="Pool" /></div>
    <div class="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <!-- Every roster, past and present, wide screens only -->
      <Card :class="[cardClass, 'hidden lg:block']" :pt="cardPt">
        <template #header>
          <div class="flex items-center gap-2">
            <i class="pi pi-users text-surface-400"></i>
            <p class="text-sm font-semibold">{{ allRosters.length }} rosters</p>
          </div>
        </template>
        <template #content>
          <nav class="mt-2 flex flex-col">
            <RouterLink
              v-for="r in allRosters"
              :key="r.name"
              :to="rosterLink(r.name)"
              class="flex flex-col border-t border-[var(--p-content-border-color)] px-4 py-2 text-sm transition-colors"
              :class="
                r.name === name
                  ? 'bg-primary/10 shadow-[inset_3px_0_0_var(--p-primary-color)]'
                  : 'hover:bg-surface-800/50'
              "
            >
              <span class="truncate font-semibold" :class="{ 'text-primary': r.name === name }">{{
                r.name
              }}</span>
              <span v-if="r.seasons" class="text-xs text-surface-400 tabular-nums">
                {{ r.seasons }} season{{ r.seasons === 1 ? '' : 's' }} · last {{ r.last }}
              </span>
            </RouterLink>
          </nav>
        </template>
      </Card>

      <div class="flex min-w-0 flex-col gap-4">
        <p v-if="error" class="text-sm text-red-500">⚠️ {{ error }}</p>
        <div v-else-if="loading && !career" class="py-8 text-center text-surface-400">
          <i class="pi pi-spinner pi-spin text-3xl"></i>
        </div>
        <p v-else-if="!career && !row" class="py-8 text-center text-sm text-surface-400">
          No roster called {{ name }} in this pool.
        </p>

        <template v-else>
          <!-- Career card -->
          <Card :class="cardClass" :pt="{ body: 'p-0' }">
            <template #content>
              <div class="flex flex-col gap-4 p-4 md:flex-row md:items-center">
                <div class="min-w-0 md:w-44">
                  <h2 class="flex items-center gap-2 truncate text-2xl font-bold">
                    {{ name }}
                  </h2>
                  <p v-if="firstSeason" class="text-sm text-surface-400">
                    First season {{ firstSeason }}
                  </p>
                </div>

                <!-- Trophy shelf: top-three finishes -->
                <div v-if="shelf.length" class="flex flex-1 flex-col items-center">
                  <div class="flex flex-wrap items-end justify-center gap-2">
                    <TrophyIcon
                      v-for="t in shelf"
                      :key="t.season"
                      :place="t.place"
                      size="4rem"
                      :year="shortSeason(t.season)"
                    />
                  </div>
                  <div class="mt-1 h-1.5 w-full max-w-72 rounded-full bg-surface-700"></div>
                </div>
                <p v-else class="flex-1 text-center text-sm text-surface-400">
                  No top-three finish yet
                </p>

                <div v-if="career" class="grid grid-cols-4 gap-2 md:w-80">
                  <div :class="tile">
                    <span :class="tileLabel">Seasons</span>
                    <span class="font-bold tabular-nums">{{ career.seasons_played }}</span>
                  </div>
                  <div :class="tile">
                    <span :class="tileLabel">Avg finish</span>
                    <span class="font-bold tabular-nums">{{
                      career.average_finish?.toFixed(1) ?? '—'
                    }}</span>
                  </div>
                  <div :class="tile">
                    <span :class="tileLabel">Avg wins</span>
                    <span class="font-bold tabular-nums">{{
                      career.average_wins?.toFixed(1) ?? '—'
                    }}</span>
                  </div>
                  <div :class="tile">
                    <span :class="tileLabel">vs proj</span>
                    <span
                      class="font-bold tabular-nums"
                      :class="
                        career.versusProjection == null
                          ? ''
                          : deltaClass(career.versusProjection, 1)
                      "
                      >{{
                        career.versusProjection == null
                          ? '—'
                          : formatDelta(career.versusProjection, 1)
                      }}</span
                    >
                  </div>
                </div>
              </div>
            </template>
          </Card>

          <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div class="flex min-w-0 flex-col gap-4">
              <!-- This season -->
              <Card v-if="row" :class="cardClass" :pt="cardPt">
                <template #header>
                  <div class="flex items-center gap-2">
                    <i class="pi pi-calendar text-surface-400"></i>
                    <p class="text-sm font-semibold">{{ season }} season</p>
                  </div>
                </template>
                <template #content>
                  <div class="grid grid-cols-4 gap-2 px-4 pt-3">
                    <div :class="tile">
                      <span :class="tileLabel">Rank</span>
                      <span class="font-bold" :class="{ 'text-primary': row.rank === 1 }">{{
                        ordinal(row.rank)
                      }}</span>
                    </div>
                    <div :class="tile">
                      <span :class="tileLabel">Record</span>
                      <span class="font-bold tabular-nums">{{ record(row.wins, row.losses) }}</span>
                    </div>
                    <div :class="tile">
                      <span :class="tileLabel">Sim</span>
                      <span class="font-bold tabular-nums">{{
                        row.expected_wins != null ? Math.round(row.expected_wins) : '—'
                      }}</span>
                    </div>
                    <div :class="tile">
                      <span :class="tileLabel">Win %</span>
                      <span class="font-bold text-primary tabular-nums">{{
                        formatWinPct(row.win_probability, row.eliminated)
                      }}</span>
                    </div>
                  </div>
                  <div class="overflow-x-auto">
                    <table class="mt-3 mb-2 w-full text-sm tabular-nums">
                      <thead>
                        <tr
                          class="text-[11px] font-semibold uppercase tracking-wide text-surface-400"
                        >
                          <th class="py-1 pl-4 text-left font-semibold">Team</th>
                          <th class="px-2 py-1 text-right font-semibold">Paid</th>
                          <th class="px-2 py-1 text-right font-semibold">Record</th>
                          <th class="px-2 py-1 text-right font-semibold">L7</th>
                          <th class="py-1 pr-4 pl-2 text-right font-semibold">Sim</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="t in seasonTeams"
                          :key="t.abbreviation"
                          class="border-t border-[var(--p-content-border-color)]"
                        >
                          <td class="py-2 pl-4">
                            <div class="flex items-center gap-2">
                              <img :src="teamLogo(t.logo_url)" alt="" class="size-5 shrink-0" />
                              <span class="font-semibold">{{ t.abbreviation }}</span>
                              <span class="hidden truncate text-xs text-surface-400 sm:inline">{{
                                nickname(t.team)
                              }}</span>
                            </div>
                          </td>
                          <td class="px-2 py-2 text-right text-surface-400">
                            {{ t.auction_price != null ? `$${t.auction_price}` : '—' }}
                          </td>
                          <td class="px-2 py-2 text-right font-semibold">
                            {{ record(t.wins, t.losses) }}
                          </td>
                          <td class="px-2 py-2 text-right">
                            {{ record(t.wins_last7, t.losses_last7) }}
                          </td>
                          <td class="py-2 pr-4 pl-2 text-right whitespace-nowrap">
                            {{ t.expected_wins != null ? Math.round(t.expected_wins) : '—' }}
                            <span
                              v-if="t.expected_wins != null && t.preseason_projected_wins != null"
                              class="text-xs"
                              :class="deltaClass(t.expected_wins - t.preseason_projected_wins)"
                              >{{ formatDelta(t.expected_wins - t.preseason_projected_wins) }}</span
                            >
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p class="px-4 pb-2 text-[11px] text-surface-400">
                    Sim change: against the preseason projection
                  </p>
                </template>
              </Card>

              <!-- Top contributing teams -->
              <Card v-if="teams.length" :class="cardClass" :pt="cardPt">
                <template #header>
                  <div class="flex items-center gap-2">
                    <i class="pi pi-flag text-surface-400"></i>
                    <p class="text-sm font-semibold">Top contributing teams</p>
                  </div>
                </template>
                <template #content>
                  <div class="grid grid-cols-2 gap-2 p-4 pt-3">
                    <div
                      v-for="t in teams"
                      :key="t.abbreviation"
                      class="flex items-center gap-2.5 rounded-lg border border-surface-700 bg-surface-900/50 px-3 py-2"
                    >
                      <img :src="teamLogo(t.logo)" alt="" class="size-7 shrink-0" />
                      <div class="min-w-0 leading-tight">
                        <p class="text-sm font-semibold tabular-nums">
                          {{ t.abbreviation }} · {{ t.wins }} W
                        </p>
                        <p class="text-xs text-surface-400">
                          {{ t.seasons }} {{ t.seasons === 1 ? 'season' : 'seasons' }}
                        </p>
                      </div>
                    </div>
                  </div>
                </template>
              </Card>
            </div>

            <!-- Season history -->
            <Card v-if="seasonsPlayed.length" :class="cardClass" :pt="cardPt">
              <template #header>
                <div class="flex items-center gap-2">
                  <i class="pi pi-history text-surface-400"></i>
                  <p class="text-sm font-semibold">Season history</p>
                </div>
              </template>
              <template #content>
                <ul class="mt-2">
                  <li
                    v-for="s in seasonsPlayed"
                    :key="s.season"
                    class="border-t border-[var(--p-content-border-color)]"
                  >
                    <RouterLink
                      :to="seasonLink(s.season)"
                      class="grid grid-cols-[3.75rem_3.75rem_minmax(0,1fr)] items-center gap-2 px-4 py-2.5 transition-colors hover:bg-surface-800/50"
                    >
                      <span class="text-sm text-surface-400 tabular-nums">{{ s.season }}</span>
                      <span class="flex items-center gap-1 text-sm font-semibold">
                        <span
                          :class="
                            s.inProgress && s.rank === 1
                              ? 'text-primary'
                              : !s.inProgress && s.rank === 1
                                ? 'text-amber-400'
                                : ''
                          "
                          >{{ ordinal(s.rank, s.tied) }}</span
                        >
                        <!-- After the place, so the places line up -->
                        <TrophyIcon
                          v-if="!s.inProgress && s.rank != null && s.rank <= 3"
                          :place="podium(s.rank)"
                          size="0.9rem"
                        />
                      </span>
                      <span class="min-w-0 leading-tight">
                        <span class="block font-semibold tabular-nums">{{
                          record(s.wins, s.losses)
                        }}</span>
                        <span class="block truncate text-xs text-surface-400">{{
                          s.teams.map((t) => t.abbreviation).join(' · ')
                        }}</span>
                      </span>
                    </RouterLink>
                  </li>
                </ul>
              </template>
            </Card>
          </div>
        </template>
      </div>
    </div>
  </AdaptiveWidth>
</template>
