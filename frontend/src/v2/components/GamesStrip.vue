<script setup lang="ts">
import { gameLine, tileBase, tileLinkHover } from '@/v2/utils/ui'
/** Today's games as a row of compact cards: live first, then upcoming, then final. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useEventListener, useResizeObserver } from '@vueuse/core'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import LiveDot from '@/components/common/LiveDot.vue'
import { useTeamColors } from '@/composables/useTeamColors'
import type { RosterRow, TeamRow, TodayGame } from '@/types/leaderboard'
import { gameFacts } from '@/v2/utils/gameFacts'
import AppIcon from './AppIcon.vue'
import ShowIfFits from './ShowIfFits.vue'
import VenueLine from './VenueLine.vue'
import {
  hasOdds,
  isPinned,
  roundLabel,
  shortLabel,
  sortGames,
  statusLabel,
  togglePin,
  winnerSide,
} from '@/v2/utils/gameCards'
import { formatChance as pct } from '@/v2/utils/format'
import { PIN } from '@/v2/utils/icons'
import { teamLogo } from '@/v2/utils/teamLogo'

const props = defineProps<{
  games: TodayGame[]
  /** The pool, by slug: pins belong to it. */
  pool: string
  /** Whether games can be pinned: only in the current season, as a past one has no games to follow. */
  pinnable: boolean
  /** The date the games are for (YYYY-MM-DD); labeled when it isn't today. */
  date: string | null
  /** Where each card links to (its game page). */
  to: (game: TodayGame) => RouteLocationRaw
  /** The pool's rosters and teams, for each card's line of pool context. */
  roster?: RosterRow[] | null
  teams?: TeamRow[] | null
}>()

const { getColors } = useTeamColors()

/**
 * A line of pool context per card (see gameFacts). Facts are chosen in strip order, so a position
 * change shows on the first card it applies to only.
 */
const facts = computed(() =>
  gameFacts(sorted.value, props.roster ?? [], props.teams ?? [], {
    // NBA's label takes the line on these cards
    skip: (g) => !!shortLabel(g),
  }),
)
/** NBA's label (a playoff series, the Cup) comes first; the pool fact fills in otherwise. */
const contextLine = (game: TodayGame) => shortLabel(game) || facts.value.get(game.game_id) || ''

/** A final's bar is all the winner's colour; null for any other game (or a tie in the data). */
function winnerColor(game: TodayGame): string | null {
  const side = winnerSide(game)
  return side ? getColors(game.away_team_tricode, game.home_team_tricode)[side] : null
}

const stripEl = ref<HTMLElement | null>(null)

/**
 * A card cut off at either end of the strip shrinks to the part that shows instead of being sliced:
 * its content is clipped at the edge and its border closes there (`--clip-l`, `--clip-r`), so while
 * scrolling it seems to contract into the edge and grow back out. Not on phones, where the row runs
 * off the screen edge instead.
 */
function clipCards() {
  const strip = stripEl.value
  if (!strip) return
  const left = strip.getBoundingClientRect().left + strip.clientLeft
  const right = left + strip.clientWidth
  for (const card of Array.from(strip.children) as HTMLElement[]) {
    const box = card.getBoundingClientRect()
    const l = Math.min(box.width, Math.max(0, left - box.left))
    const r = Math.min(box.width, Math.max(0, box.right - right))
    card.style.setProperty('--clip-l', `${l}px`)
    card.style.setProperty('--clip-r', `${r}px`)
    card.toggleAttribute('data-clipped', l > 0 || r > 0)
  }
}
let clipFrame = 0
function scheduleClip() {
  if (!clipFrame) {
    clipFrame = requestAnimationFrame(() => {
      clipFrame = 0
      clipCards()
    })
  }
}
useEventListener(stripEl, 'scroll', scheduleClip, { passive: true })
useResizeObserver(stripEl, scheduleClip)
onMounted(clipCards)
onBeforeUnmount(() => cancelAnimationFrame(clipFrame))

/** Pin or unpin; a newly pinned card jumps to the front, so the strip scrolls there to follow it. */
async function onPin(game: TodayGame) {
  const pinning = !isPinned(props.pool, game)
  togglePin(props.pool, game)
  if (!pinning) return
  await nextTick()
  stripEl.value?.scrollTo({ left: 0, behavior: 'smooth' })
}

const sorted = computed(() => sortGames(props.games, props.pinnable ? { pinsOf: props.pool } : {}))
watch(sorted, clipCards, { flush: 'post' })

const dateLabel = computed(() => {
  if (!props.date) return null
  const today = new Date().toLocaleDateString('en-CA')
  if (props.date === today) return null
  const d = new Date(`${props.date}T12:00:00`)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
})

function lost(game: TodayGame, side: 'home' | 'away'): boolean {
  const won = winnerSide(game)
  return !!won && won !== side
}

function sides(game: TodayGame) {
  return (['away', 'home'] as const).map((side) => ({
    side,
    tricode: game[`${side}_team_tricode`],
    logo: teamLogo(game[`${side}_team_logo_url`]),
    owner: game[`${side}_owner`],
    score: game[`${side}_score`],
    lost: lost(game, side),
  }))
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <p v-if="dateLabel" class="px-1 text-xs text-surface-400">{{ dateLabel }}</p>
    <p v-if="!sorted.length" class="px-1 py-2 text-sm text-surface-400">
      <i class="pi pi-calendar mr-1.5"></i>No games today
    </p>
    <!-- Phones: the row runs to the screen edges, like the Stats headline cards -->
    <div
      v-else
      ref="stripEl"
      class="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:-mb-2 sm:scroll-px-0 sm:px-0 sm:pb-2 sm:[scrollbar-width:thin]"
      role="list"
      aria-label="Today's games"
    >
      <!-- The link covers the card; the pin button sits above it (a button can't go inside a link) -->
      <div
        v-for="game in sorted"
        :key="game.game_id"
        role="listitem"
        class="group relative flex w-[calc((100%-0.5rem)/2)] shrink-0 snap-start sm:w-56 flex-col gap-1.5 px-3 py-2 transition-colors sm:[clip-path:inset(0_var(--clip-r,0px)_0_var(--clip-l,0px)_round_0.75rem)]"
        :class="[tileBase, tileLinkHover, gameLine(game.status === 2)]"
      >
        <RouterLink
          :to="props.to(game)"
          class="absolute inset-0 rounded-xl"
          :aria-label="`${game.away_team_tricode} at ${game.home_team_tricode}, open game`"
        />
        <!-- Where the strip cuts the card off, this border closes it (see clipCards) -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -inset-y-0.5 left-[calc(var(--clip-l,0px)-2px)] right-[calc(var(--clip-r,0px)-2px)] hidden rounded-xl border-2 [border-color:inherit] sm:group-data-[clipped]:block"
        ></span>
        <div class="flex items-center justify-between gap-2 text-xs">
          <span
            class="flex items-center gap-1.5 font-semibold tabular-nums"
            :class="game.status === 2 ? 'text-green-400' : 'text-surface-400'"
          >
            <LiveDot v-if="game.status === 2" :size="6" color="var(--p-green-400)" />
            {{ statusLabel(game) }}
          </span>
          <img
            v-for="logo in (game.national_broadcaster_logos ?? []).slice(0, 1)"
            :key="logo"
            :src="logo"
            alt=""
            class="ml-auto h-3 w-auto shrink-0"
          />
          <!-- Shown on hover where the screen can hover; always on touch screens -->
          <button
            v-if="pinnable"
            type="button"
            class="relative -m-1 shrink-0 rounded p-1 transition-colors"
            :class="
              isPinned(pool, game)
                ? 'text-primary'
                : 'text-surface-500 hover:text-surface-0 sm:[@media(hover:hover)]:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
            "
            :aria-pressed="isPinned(pool, game)"
            :aria-label="`${isPinned(pool, game) ? 'Unpin' : 'Pin'} ${game.away_team_tricode} at ${game.home_team_tricode}`"
            @click="onPin(game)"
          >
            <AppIcon :icon="PIN" :filled="isPinned(pool, game)" class="text-[14px]" />
          </button>
        </div>

        <div
          v-for="team in sides(game)"
          :key="team.side"
          class="flex items-center gap-2 sm:min-h-7"
          :class="{ 'pointer-events-none opacity-50': team.lost }"
        >
          <!-- A faded row paints over the card's link, so it lets taps through -->
          <!-- Rows keep a score's height even without one, so every card's bottom line lines up -->
          <!-- Phones: the logo spans two lines, tricode over owner. Wider: one line, smaller logo -->
          <img
            :src="team.logo"
            :alt="team.tricode"
            width="32"
            height="32"
            class="size-8 shrink-0 object-contain sm:size-5"
          />
          <span
            class="flex min-w-0 flex-1 flex-col leading-tight sm:flex-row sm:items-center sm:gap-2"
          >
            <span class="text-sm font-bold">{{ team.tricode }}</span>
            <span class="truncate text-xs text-surface-400" :title="team.owner ?? ''">
              {{ team.owner ?? '—' }}
            </span>
          </span>
          <span
            v-if="game.status !== 1 && team.score != null"
            class="text-xl font-bold tabular-nums"
          >
            {{ team.score }}
          </span>
        </div>

        <!--
          Bottom line, on every card at the same height: the win probability in the teams' colours
          when there are odds, the winner's colour over the result for finals, otherwise a grey
          bar over the arena
        -->
        <div class="flex flex-col gap-0.5">
          <div v-if="hasOdds(game)" class="flex h-1 overflow-hidden rounded-full">
            <div
              class="transition-all duration-500"
              :style="{
                width: pct(game.away_win_pct),
                background: getColors(game.away_team_tricode, game.home_team_tricode).away,
              }"
            ></div>
            <div
              class="flex-1"
              :style="{
                background: getColors(game.away_team_tricode, game.home_team_tricode).home,
              }"
            ></div>
          </div>
          <div
            v-else
            class="h-1 rounded-full"
            :class="{ 'bg-surface-700': !winnerColor(game) }"
            :style="winnerColor(game) ? { background: winnerColor(game)! } : undefined"
          ></div>
          <div
            v-if="hasOdds(game)"
            class="flex justify-between text-[10px] tabular-nums text-surface-400"
          >
            <span>{{ pct(game.away_win_pct) }}</span>
            <!-- With odds, NBA's label sits between the two chances -->
            <span
              v-if="shortLabel(game)"
              class="min-w-0 truncate px-1 text-center"
              :title="roundLabel(game)"
              >{{ shortLabel(game) }}</span
            >
            <!-- Otherwise the pool fact, only when it fits whole -->
            <ShowIfFits v-else-if="contextLine(game)" class="px-1">{{
              contextLine(game)
            }}</ShowIfFits>
            <span>{{ pct(game.home_win_pct) }}</span>
          </div>
          <p
            v-else-if="contextLine(game)"
            class="truncate text-[10px] text-surface-400"
            :title="contextLine(game)"
          >
            {{ contextLine(game) }}
          </p>
          <VenueLine v-else :game="game" city-only class="text-[10px] text-surface-400" />
        </div>
      </div>
    </div>
  </div>
</template>
