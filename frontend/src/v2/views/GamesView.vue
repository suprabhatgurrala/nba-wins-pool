<script setup lang="ts">
/**
 * v2 Games tab: one day's games as cards (pinned, then live, upcoming, final), a date control that
 * steps between game days, and a roster filter. The date and filter live in the URL (`?date=`,
 * `?members=`). Today's date uses the shell's live data, so it updates during games; other dates are
 * fetched on their own.
 */
import { cardClass } from '@/v2/utils/ui'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Card from 'primevue/card'
import AdaptiveWidth from '@/components/common/AdaptiveWidth.vue'
import TimeAgo from '@/components/common/TimeAgo.vue'
import GameDatePicker from '@/components/pool/GameDatePicker.vue'
import { useTodayGames } from '@/composables/useTodayGames'
import GameCard from '@/v2/components/GameCard.vue'
import RosterFilter from '@/v2/components/RosterFilter.vue'
import { gameFacts } from '@/v2/utils/gameFacts'
import { sortGames } from '@/v2/utils/gameCards'
import { usePoolContext } from '@/v2/composables/usePoolContext'

const route = useRoute()
const router = useRouter()
const { slug, season, todayGames, leaderboard, liveLoaded, liveError } = usePoolContext()
const { roster, team, lastUpdated } = leaderboard

const now = ref(new Date())
const tick = setInterval(() => (now.value = new Date()), 10_000)
onUnmounted(() => clearInterval(tick))

/** Games for a date other than the live one. */
const other = useTodayGames()

const liveDate = computed(() => todayGames.gamesDate.value)
const wantedDate = computed(() => (typeof route.query.date === 'string' ? route.query.date : null))
const onLiveDate = computed(() => !wantedDate.value || wantedDate.value === liveDate.value)
const viewDate = computed(() => wantedDate.value ?? liveDate.value)

watch(
  [wantedDate, onLiveDate, slug, season],
  ([d, live, sl, s]) => {
    if (d && !live && sl) other.fetchGamesForDate(sl, s, d)
  },
  { immediate: true },
)

const games = computed(() =>
  onLiveDate.value ? (todayGames.games.value ?? []) : (other.games.value ?? []),
)
const loading = computed(() =>
  onLiveDate.value
    ? !liveLoaded.value
    : other.loading.value || other.gamesDate.value !== viewDate.value,
)
const error = computed(() => (onLiveDate.value ? liveError.value : other.error.value))

/** Change query state without adding history entries; defaults are dropped to keep links short. */
function setQuery(changes: { date?: string | null; members?: string[] }) {
  const query = { ...route.query }
  if (changes.date !== undefined) {
    if (!changes.date || changes.date === liveDate.value) delete query.date
    else query.date = changes.date
  }
  if (changes.members !== undefined) {
    if (changes.members.length) query.members = changes.members.join(',')
    else delete query.members
  }
  router.replace({ query })
}

// Dates: the arrows step to the previous or next day with games
const gameDates = computed(() => todayGames.gameDates.value)
const prevDate = computed(() => {
  const d = viewDate.value
  return d ? ([...gameDates.value].reverse().find((x) => x < d) ?? null) : null
})
const nextDate = computed(() => {
  const d = viewDate.value
  return d ? (gameDates.value.find((x) => x > d) ?? null) : null
})

// Roster filter: a game shows if either team belongs to a picked roster
const rosterNames = computed(() =>
  (roster.value ?? []).filter((r) => r.rank != null).map((r) => r.name),
)
const members = computed({
  get: () =>
    typeof route.query.members === 'string'
      ? route.query.members.split(',').filter((m) => rosterNames.value.includes(m))
      : [],
  set: (m: string[]) => setQuery({ members: m }),
})

// Pins belong to the Overview strip; this list keeps the default order
const sorted = computed(() => sortGames(games.value))
const shown = computed(() =>
  members.value.length
    ? sorted.value.filter(
        (g) =>
          members.value.includes(g.away_owner ?? '') || members.value.includes(g.home_owner ?? ''),
      )
    : sorted.value,
)

/**
 * Pool context per game, on the live date only: the facts compare against today's standings, so they
 * don't hold for other days. The arena fallback is left out (the card already shows the arena).
 */
const facts = computed(() =>
  onLiveDate.value
    ? gameFacts(sorted.value, roster.value ?? [], team.value ?? [], () => false, {
        fallbacks: false,
      })
    : new Map<string, string>(),
)

const dayLabel = computed(() => {
  if (!viewDate.value) return ''
  const d = new Date(`${viewDate.value}T12:00:00`)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
})
const memberList = computed(() => {
  const m = members.value
  return m.length <= 2 ? m.join(' and ') : `${m.slice(0, -1).join(', ')} and ${m[m.length - 1]}`
})

// The header's divider separates it from the list on phones; the card grid on wider screens has its own gaps
const cardPt = {
  body: 'p-0',
  header: 'px-4 py-3 border-b border-[var(--p-content-border-color)] sm:border-b-0',
}
const stepClass =
  'flex size-6 sm:size-7 items-center justify-center rounded text-surface-400 transition-colors hover:bg-surface-800 hover:text-surface-0 disabled:opacity-30 disabled:hover:bg-transparent'
</script>

<template>
  <AdaptiveWidth max="72rem" class="px-4 pb-8">
    <Card :class="cardClass" :pt="cardPt">
      <template #header>
        <!-- One row on phones too: the controls tighten up below sm, and "Updated" shortens -->
        <div class="flex items-center gap-1.5 sm:gap-2">
          <div class="flex min-w-[4.5rem] flex-1 flex-col gap-0.5">
            <div class="flex items-center gap-1.5 sm:gap-2">
              <i class="pi pi-calendar text-surface-400"></i>
              <p class="text-sm font-semibold">Games</p>
            </div>
            <p
              v-if="onLiveDate && lastUpdated"
              class="flex min-w-0 gap-1 overflow-hidden whitespace-nowrap text-xs text-surface-400"
            >
              <!-- The narrowest phones keep only "1m ago" --><span
                class="hidden shrink-0 min-[380px]:inline"
                >Updated</span
              ><TimeAgo :date="lastUpdated" :now="now" />
            </p>
          </div>
          <div class="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
            <RosterFilter v-if="rosterNames.length" v-model="members" :rosters="rosterNames" />
            <div class="-mr-2 flex items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                :class="stepClass"
                :disabled="!prevDate"
                aria-label="Previous game day"
                @click="setQuery({ date: prevDate })"
              >
                <i class="pi pi-chevron-left text-[10px]"></i>
              </button>
              <GameDatePicker
                :model-value="viewDate"
                :scoreboard-date="todayGames.scoreboardDate.value"
                :game-dates="gameDates"
                :disabled="loading"
                compact
                @update:model-value="setQuery({ date: $event })"
              />
              <button
                type="button"
                :class="stepClass"
                :disabled="!nextDate"
                aria-label="Next game day"
                @click="setQuery({ date: nextDate })"
              >
                <i class="pi pi-chevron-right text-[10px]"></i>
              </button>
            </div>
          </div>
        </div>
      </template>
      <template #content>
        <p v-if="error" class="p-4 text-sm text-red-500">⚠️ {{ error }}</p>
        <div v-else-if="loading" class="py-10 text-center text-surface-400">
          <i class="pi pi-spinner pi-spin text-2xl"></i>
        </div>
        <div v-else-if="!games.length" class="px-4 py-10 text-center">
          <p class="text-sm font-semibold">No games on {{ dayLabel }}</p>
          <p class="mt-1 text-xs text-surface-400">Use the arrows to jump to the next game day.</p>
        </div>
        <div v-else-if="!shown.length" class="px-4 py-10 text-center">
          <p class="text-sm font-semibold">
            {{ memberList }} {{ members.length > 1 ? 'have' : 'has' }} no games on {{ dayLabel }}
          </p>
          <p class="mt-1 text-xs text-surface-400">
            {{ games.length }} other game{{ games.length === 1 ? '' : 's' }} ·
            <button type="button" class="text-primary hover:underline" @click="members = []">
              Show all
            </button>
          </p>
        </div>
        <div
          v-else
          class="grid divide-y divide-[var(--p-content-border-color)] sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:p-3"
        >
          <GameCard
            v-for="game in shown"
            :key="game.game_id"
            :game="game"
            :fact="facts.get(game.game_id)"
            :slug="slug"
            :season="season"
            :to="{
              name: 'v2-pool-game',
              params: { slug, gameId: game.game_id },
              query: route.query,
            }"
          />
        </div>
      </template>
    </Card>
  </AdaptiveWidth>
</template>
