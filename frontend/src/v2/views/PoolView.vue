<script setup lang="ts">
/**
 * v2 Pool: the people and the history. Champions banners, this season's rosters (each opens its
 * roster page), highlights (records), every season's top three and the career table. Phones stack the cards;
 * wide screens put history on the left and highlights and careers on the right.
 */
import {
  cardClass,
  cardPt,
  NEUTRAL_COLOR,
  tileArrow,
  tileClass,
  tileLinkHover,
} from '@/v2/utils/ui'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import AppIcon from '@/v2/components/AppIcon.vue'
import ChampionBanner from '@/v2/components/ChampionBanner.vue'
import SortHeader from '@/v2/components/SortHeader.vue'
import TrophyIcon from '@/v2/components/TrophyIcon.vue'
import { rankedRosters } from '@/v2/utils/insights'
import { poolColors, shortSeason, type Career } from '@/v2/utils/poolArchive'
import { deltaClass, formatDelta } from '@/v2/utils/range'
import { usePoolArchive } from '@/v2/composables/usePoolArchive'
import { usePoolContext } from '@/v2/composables/usePoolContext'

const { slug, season, currentSeason, leaderboard } = usePoolContext()
const archive = usePoolArchive(slug)
const { champions, seasons, careers, records, error, loading, normalized, baselineTeams } = archive

const ranked = computed(() => rankedRosters(leaderboard.roster.value ?? []))
const colors = computed(() =>
  poolColors(
    ranked.value.map((r) => r.name),
    careers.value.map((c) => c.name),
  ),
)
const colorOf = (name: string) => colors.value.get(name) ?? NEUTRAL_COLOR

/** A season, staying on the Pool tab: the current season keeps a bare URL. */
const seasonLink = (s: string) => ({
  name: 'v2-pool-pool',
  params: { slug: slug.value },
  query: s === currentSeason ? {} : { season: s },
})
const rosterLink = (name: string) => ({
  name: 'v2-pool-roster',
  params: { slug: slug.value, name },
  query: season.value === currentSeason ? {} : { season: season.value },
})

type SortKey =
  | 'seasons_played'
  | 'championships'
  | 'average_finish'
  | 'average_wins'
  | 'versusProjection'
const sortKey = ref<SortKey>('average_wins')
const sortDesc = ref(true)
function sortBy(key: SortKey) {
  if (sortKey.value === key) sortDesc.value = !sortDesc.value
  else {
    sortKey.value = key
    // A lower average finish is better, so it starts ascending
    sortDesc.value = key !== 'average_finish'
  }
}
const sortedCareers = computed(() => {
  const val = (c: Career) => c[sortKey.value] ?? (sortDesc.value ? -Infinity : Infinity)
  return [...careers.value].sort((a, b) => {
    const d = (val(a) as number) - (val(b) as number)
    return (sortDesc.value ? -d : d) || a.name.localeCompare(b.name)
  })
})

const record = (w: number, l: number) => `${w}-${l}`
/** A top-three rank as a trophy place. */
const podium = (rank: number | null) => Math.min(3, Math.max(1, rank ?? 3)) as 1 | 2 | 3
</script>

<template>
  <AdaptiveWidth max="72rem" class="px-4 pb-8">
    <p v-if="error" class="text-sm text-red-500">⚠️ {{ error }}</p>
    <div v-else-if="loading && !seasons.length" class="py-8 text-center text-surface-400">
      <i class="pi pi-spinner pi-spin text-3xl mb-2"></i>
      <p class="text-sm">Loading…</p>
    </div>

    <div v-else class="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <!-- Wide screens: Champions and Highlights side by side at the same height, then seasons down the
           left and careers on the right, their tops level. The left column is the narrower (2:3), as
           banners and the season list need less room than the highlights and careers table. On phones the columns dissolve
           (contents) and `order` stacks the cards: Champions, Careers, Highlights, Seasons -->
      <Card
        v-if="champions.length"
        class="order-1 min-w-0 overflow-hidden lg:order-none lg:self-stretch rounded-xl border-2 border-amber-700/70"
        :pt="{ body: 'p-0', root: 'bg-amber-950/20' }"
      >
        <template #content>
          <div class="flex items-center gap-2 border-b border-amber-900/60 px-4 py-3">
            <TrophyIcon :place="1" size="1.1rem" />
            <p class="text-sm font-semibold text-amber-400">Champions</p>
          </div>
          <div class="flex items-start gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:none]">
            <RouterLink
              v-for="c in champions"
              :key="`${c.season}-${c.name}`"
              :to="seasonLink(c.season)"
              class="transition-transform hover:-translate-y-0.5"
              :title="`${c.name}, ${c.season}`"
            >
              <!-- The season being viewed has the bigger banner -->
              <ChampionBanner
                :name="c.name"
                :season="c.season"
                :width="c.season === season ? 84 : undefined"
              />
            </RouterLink>
          </div>
        </template>
      </Card>

      <Card
        v-if="records.length"
        :class="[cardClass, 'order-3 min-w-0 lg:order-none lg:self-stretch']"
        :pt="cardPt"
      >
        <template #header>
          <div class="flex items-center gap-2">
            <i class="pi pi-star text-surface-400"></i>
            <p class="text-sm font-semibold">Highlights</p>
          </div>
        </template>
        <template #content>
          <!-- A sideways scroller on phones; wide screens share the row between the tiles, so all fit -->
          <div
            class="flex snap-x scroll-px-4 gap-2 overflow-x-auto p-4 pt-3 [scrollbar-width:none]"
          >
            <RouterLink
              v-for="t in records"
              :key="t.key"
              :to="seasonLink(t.season)"
              class="flex w-36 shrink-0 snap-start flex-col gap-0.5 lg:w-auto lg:min-w-30 lg:flex-1 lg:shrink lg:basis-0 px-3 py-2"
              :class="[tileClass, tileLinkHover]"
            >
              <span
                class="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold whitespace-nowrap text-surface-400"
              >
                <AppIcon :icon="t.icon" class="text-[11px]" />{{ t.label }}
              </span>
              <span class="flex items-baseline gap-1 whitespace-nowrap tabular-nums">
                <span class="text-xl font-bold">{{ t.value }}</span>
                <span v-if="t.unit" class="text-xs text-surface-400">{{ t.unit }}</span>
                <span
                  v-if="t.delta"
                  class="ml-0.5 text-sm font-semibold"
                  :class="deltaClass(t.delta)"
                  >{{ formatDelta(t.delta) }}</span
                >
              </span>
              <!-- Who wraps rather than cuts off; the season link sits in the bottom right -->
              <span class="flex min-w-0 items-center gap-1.5 text-xs text-surface-400">
                <template v-if="t.team">
                  <span>{{ t.team }}</span>
                  <span
                    class="h-3 w-[3px] shrink-0 rounded-full"
                    :style="{ background: colorOf(t.roster ?? '') }"
                  ></span>
                </template>
                <span class="min-w-0">{{ t.who }}</span>
              </span>
              <span class="mt-auto self-end pt-0.5 text-xs text-primary tabular-nums"
                >{{ shortSeason(t.season) }} ›</span
              >
            </RouterLink>
          </div>
        </template>
      </Card>

      <!-- Left on wide screens: seasons -->
      <div class="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
        <!-- Seasons, each with its top three -->
        <Card v-if="seasons.length" :class="[cardClass, 'order-5 min-w-0']" :pt="cardPt">
          <template #header>
            <div class="flex items-center gap-2">
              <i class="pi pi-history text-surface-400"></i>
              <p class="text-sm font-semibold">Seasons</p>
            </div>
          </template>
          <template #content>
            <ul class="px-4 pb-1">
              <li
                v-for="s in seasons"
                :key="s.season"
                class="border-t border-[var(--p-content-border-color)] py-3 first:border-t-0"
              >
                <RouterLink :to="seasonLink(s.season)" class="group flex flex-col gap-1.5">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <p class="font-semibold">
                        <span class="transition-colors group-hover:text-primary">{{
                          s.season
                        }}</span>
                        <span
                          v-if="s.season === season"
                          class="ml-1.5 text-sm font-normal text-primary"
                          >• Viewing</span
                        >
                      </p>
                      <p class="text-xs text-surface-400">
                        {{ s.rosterCount }} rosters<template v-if="s.teamsEach">
                          · {{ s.teamsEach }} teams each</template
                        >
                      </p>
                    </div>
                    <span
                      class="flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase"
                      :class="s.inProgress ? 'text-primary' : 'text-surface-400'"
                    >
                      {{ s.inProgress ? 'In progress' : 'Final' }}
                    </span>
                  </div>
                  <ol class="flex flex-col gap-0.5">
                    <li
                      v-for="(p, i) in s.standings.slice(0, 3)"
                      :key="p.name"
                      class="flex items-center gap-2 text-sm"
                      :class="i === 0 ? 'text-surface-0' : 'text-surface-400'"
                    >
                      <span class="flex w-5 justify-center">
                        <TrophyIcon
                          v-if="!s.inProgress && p.rank <= 3"
                          :place="podium(p.rank)"
                          size="0.95rem"
                        />
                        <span v-else class="text-xs text-surface-400 tabular-nums"
                          >{{ p.rank }}.</span
                        >
                      </span>
                      <span :class="{ 'font-semibold': i === 0 }">{{ p.name }}</span>
                      <span class="ml-auto tabular-nums" :class="{ 'font-semibold': i === 0 }">{{
                        record(p.wins, p.losses)
                      }}</span>
                    </li>
                  </ol>
                </RouterLink>
              </li>
            </ul>
          </template>
        </Card>
      </div>

      <!-- Right on wide screens: careers -->
      <div class="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
        <Card v-if="careers.length" :class="[cardClass, 'order-2 min-w-0']" :pt="cardPt">
          <template #header>
            <div class="flex items-center gap-2">
              <i class="pi pi-id-card text-surface-400"></i>
              <p class="text-sm font-semibold">Careers</p>
            </div>
          </template>
          <template #content>
            <div class="mt-2 overflow-x-auto">
              <table class="w-full text-[13px] tabular-nums sm:text-sm">
                <thead>
                  <tr
                    class="text-[10px] font-semibold uppercase tracking-wide text-surface-400 sm:text-[11px]"
                  >
                    <th class="py-1.5 pl-3 text-left font-semibold sm:pl-4">Roster</th>
                    <th
                      v-for="[key, label, short] in [
                        ['seasons_played', 'Szn', undefined],
                        ['championships', 'Titles', undefined],
                        ['average_finish', 'Avg fin', 'Fin'],
                        ['average_wins', 'Avg W', 'W'],
                        ['versusProjection', 'vs proj', 'Proj'],
                      ] as const"
                      :key="key"
                      class="px-1.5 py-1.5 text-right font-semibold last:pr-3 sm:px-2 sm:last:pr-4"
                    >
                      <div class="flex justify-end">
                        <!-- Buttons don't inherit the row's caps -->
                        <SortHeader
                          class="uppercase tracking-wide"
                          :full="label"
                          :short="short"
                          :dir="sortKey === key ? (sortDesc ? 'desc' : 'asc') : null"
                          @toggle="sortBy(key)"
                        />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="c in sortedCareers"
                    :key="c.name"
                    class="border-t border-[var(--p-content-border-color)]"
                  >
                    <td class="py-2 pl-3 whitespace-nowrap sm:pl-4">
                      <RouterLink
                        :to="rosterLink(c.name)"
                        class="group inline-flex items-center gap-0.5 font-semibold transition-colors hover:text-primary"
                      >
                        {{ c.name }}
                        <i
                          class="pi pi-angle-right text-xs text-surface-500"
                          :class="tileArrow"
                        ></i>
                      </RouterLink>
                    </td>
                    <td class="px-1.5 py-2 text-right sm:px-2">{{ c.seasons_played }}</td>
                    <td class="px-1.5 py-2 text-right sm:px-2">
                      <!-- Up to three trophies side by side, then one with a count -->
                      <span
                        v-if="c.championships"
                        class="inline-flex items-center gap-0.5 font-semibold text-amber-400"
                        :title="`${c.championships} title${c.championships === 1 ? '' : 's'}`"
                      >
                        <template v-if="c.championships <= 3">
                          <TrophyIcon
                            v-for="i in c.championships"
                            :key="i"
                            :place="1"
                            size="0.8rem"
                          />
                        </template>
                        <template v-else
                          ><TrophyIcon :place="1" size="0.8rem" />×{{ c.championships }}</template
                        >
                      </span>
                    </td>
                    <td class="px-1.5 py-2 text-right sm:px-2">
                      {{ c.average_finish?.toFixed(1) ?? '—' }}
                    </td>
                    <td class="px-1.5 py-2 text-right sm:px-2">
                      {{ c.average_wins?.toFixed(1) ?? '—' }}
                    </td>
                    <td
                      class="py-2 pr-3 pl-1.5 text-right whitespace-nowrap sm:pr-4 sm:pl-2"
                      :class="c.versusProjection == null ? '' : deltaClass(c.versusProjection, 1)"
                    >
                      {{ c.versusProjection == null ? '—' : formatDelta(c.versusProjection, 1) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="normalized && baselineTeams" class="px-4 py-2 text-[11px] text-surface-400">
              Avg W adjusted to {{ baselineTeams }} teams
            </p>
          </template>
        </Card>
      </div>
    </div>
  </AdaptiveWidth>
</template>
